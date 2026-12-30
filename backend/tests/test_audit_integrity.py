import unittest
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.database import Base
from backend.main import confirm_trip
from backend.models import Centre, Trolley, Trip
from backend.schemas import SlipConfirm
from backend.services.adaption_service import AdaptionService
from backend.services.engine import pick_audit_trolley, recalculate_centre_status


class AuditIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.session = sessionmaker(bind=self.engine)()
        self.centre = Centre(name="Test Centre", district="Bijnor")
        self.session.add(self.centre)
        self.session.flush()
        self.trolley = Trolley(anonymous_id="TEST-1", centre_id=self.centre.id, baseline_empty_weight=1600)
        self.other_trolley = Trolley(anonymous_id="TEST-2", centre_id=self.centre.id, baseline_empty_weight=1600)
        self.session.add_all([self.trolley, self.other_trolley])
        self.session.commit()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def make_audit_and_slip(self, trolley=None, audit_created_at=None, slip_created_at=None):
        trolley = trolley or self.trolley
        audit = Trip(
            trolley_id=trolley.id,
            centre_id=self.centre.id,
            outside_gross_weight=9100,
            outside_empty_weight=1600,
            outside_cane_weight=7500,
            source="MYSTERY",
            status="AUDIT_SELECTED",
            created_at=audit_created_at or datetime.utcnow() - timedelta(minutes=5),
        )
        slip = Trip(
            trolley_id=trolley.id,
            centre_id=self.centre.id,
            gross_weight=8950,
            centre_empty_weight=1600,
            source="FARMER",
            status="PENDING",
            created_at=slip_created_at or datetime.utcnow(),
        )
        self.session.add_all([audit, slip])
        self.session.commit()
        return audit, slip

    def test_confirmation_pairs_only_the_requested_audit_and_calculates_shortfall(self):
        audit, slip = self.make_audit_and_slip()

        result = confirm_trip(
            SlipConfirm(trip_id=slip.id, mystery_trip_id=audit.id),
            self.session,
        )

        self.assertEqual(result.mystery_trip_id, audit.id)
        self.assertEqual(result.centre_cane_weight, 7350)
        self.assertEqual(result.outside_cane_weight, 7500)
        self.assertEqual(result.shortfall_kg, 150)

    def test_confirmation_rejects_an_audit_for_a_different_trolley(self):
        audit, slip = self.make_audit_and_slip()
        slip.trolley_id = self.other_trolley.id
        self.session.commit()

        with self.assertRaises(HTTPException) as error:
            confirm_trip(SlipConfirm(trip_id=slip.id, mystery_trip_id=audit.id), self.session)

        self.assertEqual(error.exception.status_code, 400)

    def test_confirmation_rejects_audit_outside_pairing_window(self):
        now = datetime.utcnow()
        audit, slip = self.make_audit_and_slip(
            audit_created_at=now - timedelta(minutes=181),
            slip_created_at=now,
        )

        with self.assertRaises(HTTPException) as error:
            confirm_trip(SlipConfirm(trip_id=slip.id, mystery_trip_id=audit.id), self.session)

        self.assertEqual(error.exception.status_code, 400)

    def test_confirmation_does_not_implicitly_pair_a_pending_audit(self):
        _, slip = self.make_audit_and_slip()

        result = confirm_trip(SlipConfirm(trip_id=slip.id), self.session)

        self.assertIsNone(result.mystery_trip_id)
        self.assertIsNone(result.outside_cane_weight)

    def test_a_mystery_audit_cannot_be_paired_twice(self):
        audit, first_slip = self.make_audit_and_slip()
        confirm_trip(SlipConfirm(trip_id=first_slip.id, mystery_trip_id=audit.id), self.session)
        second_slip = Trip(
            trolley_id=self.trolley.id,
            centre_id=self.centre.id,
            gross_weight=8950,
            centre_empty_weight=1600,
            source="FARMER",
            status="PENDING",
        )
        self.session.add(second_slip)
        self.session.commit()

        with self.assertRaises(HTTPException) as error:
            confirm_trip(SlipConfirm(trip_id=second_slip.id, mystery_trip_id=audit.id), self.session)

        self.assertEqual(error.exception.status_code, 409)

    def test_repeated_tests_from_one_trolley_count_as_one_farmer(self):
        for _ in range(10):
            self.session.add(Trip(
                trolley_id=self.trolley.id,
                centre_id=self.centre.id,
                outside_cane_weight=10000,
                centre_cane_weight=9700,
                source="JUDGE",
                status="SHORTFALL",
            ))
        self.session.commit()

        stats = recalculate_centre_status(self.session, self.centre)

        self.assertEqual(stats["test_count"], 1)
        self.assertEqual(stats["status"], "NORMAL")

    def test_distinct_farmer_thresholds_set_watch_and_inspect(self):
        trolleys = [self.trolley, self.other_trolley]
        for index in range(8):
            trolley = Trolley(anonymous_id=f"TEST-{index + 3}", centre_id=self.centre.id, baseline_empty_weight=1600)
            self.session.add(trolley)
            trolleys.append(trolley)
        self.session.flush()

        for trolley in trolleys[:5]:
            self.session.add(Trip(
                trolley_id=trolley.id,
                centre_id=self.centre.id,
                outside_cane_weight=10000,
                centre_cane_weight=9850,
                source="MYSTERY",
                status="VERIFIED",
            ))
        self.session.commit()
        watch_stats = recalculate_centre_status(self.session, self.centre)
        self.assertEqual(watch_stats["test_count"], 5)
        self.assertEqual(watch_stats["avg_gap_pct"], 1.5)
        self.assertEqual(watch_stats["status"], "WATCH")

        for trolley in trolleys[:5]:
            self.session.query(Trip).filter_by(trolley_id=trolley.id).update({"centre_cane_weight": 9800})
        for trolley in trolleys[5:]:
            self.session.add(Trip(
                trolley_id=trolley.id,
                centre_id=self.centre.id,
                outside_cane_weight=10000,
                centre_cane_weight=9800,
                source="MYSTERY",
                status="SHORTFALL",
            ))
        self.session.commit()
        inspect_stats = recalculate_centre_status(self.session, self.centre)
        self.assertEqual(inspect_stats["test_count"], 10)
        self.assertEqual(inspect_stats["avg_gap_pct"], 2.0)
        self.assertEqual(inspect_stats["status"], "INSPECT")

    def test_image_upload_requires_manual_review_without_external_ocr(self):
        parsed = AdaptionService().extract_upload(
            b"\xff\xd8\xff\x00Gross 9000 Tare 1600",
            "image/jpeg",
            "slip.jpg",
        )

        self.assertIsNone(parsed["gross_weight"])
        self.assertIsNone(parsed["tare_weight"])
        self.assertEqual(parsed["confidence"], "manual_review_required")

    def test_audit_picker_skips_trolleys_already_tested_today(self):
        self.session.add(Trip(
            trolley_id=self.trolley.id,
            centre_id=self.centre.id,
            outside_gross_weight=9100,
            outside_empty_weight=1600,
            outside_cane_weight=7500,
            centre_cane_weight=7350,
            source="MYSTERY",
            status="SHORTFALL",
        ))
        self.session.commit()

        selected = pick_audit_trolley(self.session, self.centre.id)

        self.assertEqual(selected.id, self.other_trolley.id)


if __name__ == "__main__":
    unittest.main()
