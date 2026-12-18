CREATE TABLE `alert_evaluations` (
	`id` integer PRIMARY KEY,
	`prediction_id` integer NOT NULL,
	`threshold_km` integer NOT NULL,
	`event_type` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`policy_version` text NOT NULL,
	`created_at_utc` text NOT NULL,
	CONSTRAINT `fk_alert_evaluations_prediction_id_predictions_id_fk` FOREIGN KEY (`prediction_id`) REFERENCES `predictions`(`id`) ON DELETE RESTRICT,
	CONSTRAINT `alert_evaluations_prediction_event_unique` UNIQUE(`prediction_id`,`threshold_km`,`event_type`,`policy_version`),
	CONSTRAINT "alert_evaluations_threshold_check" CHECK("threshold_km" IN (100, 200)),
	CONSTRAINT "alert_evaluations_event_type_check" CHECK("event_type" IN ('activated', 'withdrawn', 'reactivated', 'probability_changed')),
	CONSTRAINT "alert_evaluations_active_check" CHECK("active" IN (0, 1)),
	CONSTRAINT "alert_evaluations_policy_version_check" CHECK(length(trim("policy_version")) > 0),
	CONSTRAINT "alert_evaluations_created_at_utc_check" CHECK(strftime('%Y-%m-%dT%H:%M:%SZ', "created_at_utc", '+0 seconds') IS "created_at_utc")
) STRICT;
--> statement-breakpoint
CREATE TABLE `alerts` (
	`id` integer PRIMARY KEY,
	`evaluation_id` integer NOT NULL,
	`delivery_channel` text NOT NULL,
	`acknowledged` integer DEFAULT false NOT NULL,
	`created_at_utc` text NOT NULL,
	CONSTRAINT `fk_alerts_evaluation_id_alert_evaluations_id_fk` FOREIGN KEY (`evaluation_id`) REFERENCES `alert_evaluations`(`id`) ON DELETE RESTRICT,
	CONSTRAINT `alerts_evaluation_channel_unique` UNIQUE(`evaluation_id`,`delivery_channel`),
	CONSTRAINT "alerts_delivery_channel_check" CHECK("delivery_channel" = 'daily_watchlist'),
	CONSTRAINT "alerts_acknowledged_check" CHECK("acknowledged" IN (0, 1)),
	CONSTRAINT "alerts_created_at_utc_check" CHECK(strftime('%Y-%m-%dT%H:%M:%SZ', "created_at_utc", '+0 seconds') IS "created_at_utc")
) STRICT;
