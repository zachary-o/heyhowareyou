-- Refresh and upgrade curated Top Openers (/explore) with punchier, behavioral-science-calibrated lines
-- Zero AI-tell dashes, preserving existing UUIDs (01..29) so prior bookmarks stay intact, plus 3 new entries (30..32).
-- Idempotent: safe to run multiple times on production.

insert into public.users (id, credits, is_premium)
values ('system_curated', 0, false)
on conflict (id) do nothing;

with raw_seed (id, text, score, feedback, age_offset) as (
  values
    (
      '00000000-0000-4000-8000-000000000001'::uuid,
      'If I guess one random fact about you on the first try, we grab drinks. If I''m wrong, we grab drinks anyway.',
      9,
      'Playful win-win wager with effortless confidence that gives them an easy excuse to reply either way.',
      interval '1 hour'
    ),
    (
      '00000000-0000-4000-8000-000000000002'::uuid,
      'I need you to stop looking at me like that in your photos, I''m trying to behave this week.',
      9,
      'Sharp photo role-reversal that playfully accuses them of flirting instead of putting them on a pedestal.',
      interval '2 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000003'::uuid,
      'I think it''s time we complicated each other''s lives a little.',
      9,
      'Ultra-punchy 11-word assumed familiarity that sparks instant romantic tension without needing a question mark.',
      interval '4 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000004'::uuid,
      'Quick vibe check: spontaneous last-minute plans or calendar invite three days ahead?',
      9,
      'Crisp four-word binary choice that feels effortless on a phone screen while hinting at a first date.',
      interval '6 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000005'::uuid,
      'I already have a theory about you, and it''s either 100% spot-on or wildly off. Want to hear it?',
      9,
      'Open-loop curiosity hook that is almost impossible to leave on read because everyone wants to hear the guess.',
      interval '9 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000006'::uuid,
      'Flip a coin with me: heads we grab drinks this week, tails you pick the spot.',
      9,
      'Short, cheeky win-win line that lands cleanly inside a three-second lock-screen preview.',
      interval '12 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000007'::uuid,
      'Pick our pace right now: trading mildly unhinged hot takes or skipping straight to Thursday drinks?',
      9,
      'Hands them control over the pace of conversation while keeping both choices fun and flirty.',
      interval '15 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000008'::uuid,
      'Quick deal: give me two truths and a lie, and if I spot the lie, first round is on you.',
      9,
      'Upgrades a familiar icebreaker into a playful first-round bet with built-in date momentum.',
      interval '18 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000009'::uuid,
      'You look like trouble in the exact proportion my week was missing. Am I reading that right?',
      9,
      'Flirty, concise tease paired with a light check-in that invites playful pushback.',
      interval '21 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000010'::uuid,
      'When''s our whirlwind coffee-shop romance starting, this weekend or are we playing it cool first?',
      9,
      'Assumed familiarity with self-aware humor that skips dry greetings and floats an easy coffee plan.',
      interval '24 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000011'::uuid,
      'Shall we get married right away or pretend to be normal and grab coffee first?',
      8,
      'Charmingly exaggerated contrast that breaks the ice fast and makes coffee sound effortless.',
      interval '28 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000012'::uuid,
      'Before I get invested, are you actually fun in person or just dangerously photogenic?',
      8,
      'Balances attraction with a light challenge so they feel compelled to playfully defend themselves.',
      interval '32 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000013'::uuid,
      'Serious compatibility test: quiet corner booth with good drinks or lively spot where we people-watch?',
      8,
      'Places both of you inside a vivid first-date setting while keeping the answer low-pressure.',
      interval '36 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000014'::uuid,
      'Full transparency, I swiped right in about half a second. Give me one green flag so I look smart.',
      8,
      'Warm flattery without simping, giving them an easy prompt to share one fun thing about themselves.',
      interval '40 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000015'::uuid,
      'Give me your most harmless controversial opinion so I know if we''re soulmates or mortal enemies.',
      9,
      'Playful high-contrast framing that pulls out real personality in one quick sentence.',
      interval '44 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000016'::uuid,
      'Rock, paper, scissors for who picks the first-date spot. I already threw mine, your move.',
      8,
      'Interactive micro-game that takes literally one word to reply and jump straight into banter.',
      interval '48 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000017'::uuid,
      'Let''s skip three days of polite small talk and go straight to arguing over where to eat.',
      8,
      'Fast-forwards past awkward small talk into relaxed, familiar energy.',
      interval '52 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000018'::uuid,
      'Be honest, are you an up-at-7am getting life together person or a three-snoozes-minimum person?',
      8,
      'Relatable everyday either-or choice that takes five seconds to answer between errands.',
      interval '56 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000019'::uuid,
      'No rehearsed pickup line here, you genuinely caught my eye and look fun to grab a drink with.',
      8,
      'Calm, grounded directness that cuts straight through over-scripted dating app noise.',
      interval '60 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000020'::uuid,
      'Quick gut check: voice notes that turn into mini podcasts or short rapid-fire texts?',
      8,
      'Light modern texting question that doubles as a smooth check on their communication style.',
      interval '64 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000021'::uuid,
      'Settle this for me: morning coffee date at 11 or evening drinks at 8, where do you shine?',
      8,
      'Finds out their ideal first-date vibe disguised as an effortless preference question.',
      interval '68 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000022'::uuid,
      'Crucial travel test: window seat for the view or aisle seat for an easy escape?',
      8,
      'Universal, funny A/B choice that works cleanly even when their bio is completely blank.',
      interval '72 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000023'::uuid,
      'Are we about to have an actually good dating-app conversation or did I just jinx it?',
      8,
      'Self-aware pattern interrupt that earns an easy smile in a crowded match queue.',
      interval '76 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000024'::uuid,
      'I was going to play it cool and wait until tomorrow to text, then decided against it. How''s your night?',
      8,
      'Disarming honesty that makes a warm evening check-in feel personal rather than lazy.',
      interval '80 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000025'::uuid,
      'Important ruling before we go further: do you share food at dinner or guard your plate with your life?',
      8,
      'Playful food-sharing debate that practically everyone has an immediate opinion on.',
      interval '84 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000026'::uuid,
      'You look like great company and even better banter. Free for a quick coffee or drink this week?',
      8,
      'Confident, grown-up invite that respects their time without sounding stiff.',
      interval '88 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000027'::uuid,
      'Weekend morning test: zero alarms until noon or already out the door with iced coffee by 9?',
      8,
      'Concrete lifestyle A/B hook anyone can answer in three words.',
      interval '92 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000028'::uuid,
      'You''re giving strong main-character energy and now I''m curious if your taste in music backs it up.',
      9,
      'Playful statement with a subtle tease that prompts them to share a favorite artist without an interview tone.',
      interval '96 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000029'::uuid,
      'Skipping the cheesy pickup lines 😄 you''re really cute and I''d love to grab a drink sometime if you''re down.',
      7,
      'Sincere, relaxed, and zero-pressure directness with a natural human tone.',
      interval '100 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000030'::uuid,
      'Alright, we matched. Now we just need a slightly better how-we-met story to tell people, any pitches?',
      8,
      'Invites playful co-conspirator storytelling right from message one.',
      interval '104 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000031'::uuid,
      'Quick tie-breaker before I trust your judgment: sweet breakfast person or savory breakfast person?',
      8,
      'Effortless low-stakes opinion check that gets an instant reply at any hour.',
      interval '108 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000032'::uuid,
      'Tell me the best spontaneous decision you''ve made lately, I need to gauge your chaos level.',
      8,
      'Flirty framing that turns a story prompt into a fun personality challenge.',
      interval '112 hours'
    )
),
normalized_seed as (
  select
    id,
    text,
    score,
    feedback,
    age_offset,
    trim(
      regexp_replace(
        lower(regexp_replace(text, '[''’ʼ`]', '', 'g')),
        '[^[:alnum:]]+',
        ' ',
        'g'
      )
    ) as normalized_text
  from raw_seed
)
insert into public.openers (
  id,
  user_id,
  text,
  normalized_text,
  score,
  feedback,
  is_public,
  source,
  has_screenshots,
  created_at
)
select
  s.id,
  'system_curated',
  s.text,
  s.normalized_text,
  s.score,
  s.feedback,
  true,
  'user',
  false,
  now() - s.age_offset
from normalized_seed s
where not exists (
  select 1
  from public.openers o
  where o.id <> s.id
    and o.is_public = true
    and o.normalized_text = s.normalized_text
)
on conflict (id) do update
  set
    text = excluded.text,
    normalized_text = excluded.normalized_text,
    score = excluded.score,
    feedback = excluded.feedback,
    is_public = true,
    source = 'user',
    has_screenshots = false
  where public.openers.user_id = 'system_curated';
