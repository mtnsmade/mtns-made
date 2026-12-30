-- Member Non-Payment Lifecycle SOP
-- Use the retention_warning_sent flag to make sure the day-20 warning is sent once.
-- subscription_lapsed_at (from 007_subscription_status.sql) is stamped by
-- memberstack-webhook's updateSubscriptionStatus() and used as the grace-period clock start.

COMMENT ON COLUMN members.retention_warning_sent IS
  'True once the day-20 final retention warning email has been sent for the current lapse (Member Non-Payment Lifecycle SOP). Reset to false whenever a member is restored to active.';
