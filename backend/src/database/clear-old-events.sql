BEGIN;

DELETE FROM events
WHERE start_time < now() - interval '2 hours';

-- deletes bookmaker_events that were never matched to an event
DELETE FROM bookmaker_events
WHERE start_time < now() - interval '2 hours';

COMMIT;
