-- Seed initial curated Top Openers (/explore) so paying customers immediately get a rich library
-- Idempotent: safe to run multiple times without creating duplicate rows.

insert into public.users (id, credits, is_premium)
values ('system_curated', 0, false)
on conflict (id) do nothing;

with seed_rows (id, text, score, feedback, age_offset) as (
  values
    (
      '00000000-0000-4000-8000-000000000001'::uuid,
      'If I guess a random fact about you on the first try, we grab drinks. If I''m wrong… we grab drinks anyway so you can correct me.',
      9,
      'Playful win-win bet with confident charm — gives them an effortless reason to reply regardless of your guess.',
      interval '1 hour'
    ),
    (
      '00000000-0000-4000-8000-000000000002'::uuid,
      'No rehearsed line here — you genuinely caught my eye and seem like someone fun to grab a drink with.',
      9,
      'Calm, sincere confidence that stands out immediately against try-hard pickup lines.',
      interval '3 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000003'::uuid,
      'Quick vibe check before we go any further: spontaneous last-minute plans or calendar invite three days ahead?',
      9,
      'Crisp binary choice anyone can answer in seconds while naturally hinting at how you two would plan a date.',
      interval '5 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000004'::uuid,
      'You look like trouble in the exact proportion my week was missing. Am I reading that right?',
      9,
      'Flirty, concise tease with a light question hook at the end that invites playful pushback.',
      interval '8 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000005'::uuid,
      'Shall we just get married right away or pretend to be normal and meet for coffee first?',
      8,
      'Charmingly exaggerated contrast that skips small talk and floats an easy coffee invite.',
      interval '11 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000006'::uuid,
      'I was going to try being mysterious and wait until tomorrow to message, and then decided that''s dumb. How''s your evening going?',
      8,
      'Self-aware, disarming honesty that makes an ordinary check-in feel human and warm.',
      interval '14 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000007'::uuid,
      'Serious first-impression test: quiet corner booth with good drinks or loud spot where we people-watch everyone else?',
      8,
      'Puts both of you inside a fun first-date scene while keeping the reply completely low-pressure.',
      interval '17 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000008'::uuid,
      'Okay, full transparency: I swiped right in about 0.8 seconds. Tell me one green flag so I look smart for doing it.',
      8,
      'Flattering without putting them on a pedestal, and hands them an easy prompt to brag lightly.',
      interval '20 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000009'::uuid,
      'Quick deal: you tell me two truths and a lie, and if I spot the lie, first round is on you.',
      9,
      'Turns a classic icebreaker into a playful first-round wager with clear forward momentum.',
      interval '24 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000010'::uuid,
      'You look like good company and even better conversation. Free for a quick coffee or drink sometime this week?',
      8,
      'Warm, grown-up directness that respects their time and goes straight to a low-key invite.',
      interval '28 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000011'::uuid,
      'Be honest — are you an "up early getting life together" person or a "three snoozes minimum" person?',
      8,
      'Relatable everyday A/B choice that takes zero effort to answer on a phone screen.',
      interval '32 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000012'::uuid,
      'Before we start chatting, I need to know if you''re actually fun in person or just dangerously photogenic.',
      8,
      'Cheeky compliment-plus-challenge balance that sparks quick banter.',
      interval '36 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000013'::uuid,
      'I have a theory about you already, and I''m either 100% spot-on or wildly off. Want to hear it?',
      9,
      'Pure curiosity hook — almost impossible to leave on read because people always want to hear the guess.',
      interval '40 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000014'::uuid,
      'Pick our energy right now: trading mildly unhinged hot takes or skipping straight to planning Thursday night?',
      9,
      'Lets them choose the pace of the chat while keeping both options fun and flirty.',
      interval '44 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000015'::uuid,
      'I promised myself I''d actually message matches I''m excited about instead of letting them sit there — so hi, glad we matched.',
      8,
      'Genuine and refreshing without sounding overeager; immediately sets a friendly tone.',
      interval '48 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000016'::uuid,
      'Rock, paper, scissors for who picks the first-date spot — I already threw mine, your move.',
      8,
      'Interactive micro-game that requires only one word to jump straight into banter.',
      interval '52 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000017'::uuid,
      'Give me your most harmless controversial opinion so I know whether we''re soulmates or mortal enemies.',
      9,
      'Playful framing that pulls out real personality in one sentence without feeling heavy.',
      interval '56 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000018'::uuid,
      'Settle a debate for me: coffee date at 11am or drinks at 8pm — which one brings out your best conversation?',
      8,
      'Smoothly gauges their ideal first-date vibe disguised as a light opinion question.',
      interval '60 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000019'::uuid,
      'On a scale from 1 to "deleting the app together next Tuesday," how optimistic are we feeling about this match?',
      8,
      'Witty meta-humor about dating apps that invites an equally playful rating back.',
      interval '64 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000020'::uuid,
      'So I''ll skip trying to find a cheesy pickup line 😄 I just wanted to say you''re really cute, and I''d love to hang out sometime if you''re up for it.',
      7,
      'Refreshingly sincere, self-aware, and low-pressure — works well when you want zero games.',
      interval '68 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000021'::uuid,
      'Wait — are we about to have a genuinely good conversation on a dating app, or should I not jinx it?',
      8,
      'Light, relatable pattern interrupt that gets an easy laugh in a crowded match inbox.',
      interval '72 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000022'::uuid,
      'Let''s skip the three days of polite small talk and pretend we''re already arguing over where to eat tonight.',
      8,
      'Fast-forwards past awkward greetings into fun, familiar energy.',
      interval '76 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000023'::uuid,
      'Crucial compatibility check: window seat so you control the view, or aisle seat for easy escape?',
      8,
      'Universal, funny either/or question that works on literally any profile.',
      interval '80 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000024'::uuid,
      'Okay I''m terrible at dramatic opening lines, so I''m going with simple: you''re super attractive and I wanted to say hey.',
      8,
      'Relaxed, honest compliment without trying too hard — easy to warm up to.',
      interval '84 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000025'::uuid,
      'Flip a coin: heads we grab drinks this week, tails you pick the spot.',
      8,
      'Short, cheeky win-win line that fits cleanly in a lock-screen notification.',
      interval '88 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000026'::uuid,
      'Quick gut answer, don''t overthink it: voice notes that turn into mini podcasts, or short rapid-fire texts?',
      8,
      'Fun modern texting question that also tells you how they actually like to communicate.',
      interval '92 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000027'::uuid,
      'Important question before I get attached: do you share food at restaurants or guard your plate with your life?',
      7,
      'Playful food-sharing debate everyone has an instant opinion on.',
      interval '96 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000028'::uuid,
      'Weekend morning test: sleeping in with zero alarms or already out the door by 9am?',
      8,
      'Simple, low-friction lifestyle choice that takes four words to answer.',
      interval '100 hours'
    ),
    (
      '00000000-0000-4000-8000-000000000029'::uuid,
      'Alright, we matched — now we just need a slightly better "how we met" story to tell people. Any ideas?',
      7,
      'Invites creative co-conspirator banter right from the first message.',
      interval '104 hours'
    )
)
insert into public.openers (id, user_id, text, score, feedback, is_public, created_at)
select
  s.id,
  'system_curated',
  s.text,
  s.score,
  s.feedback,
  true,
  now() - s.age_offset
from seed_rows s
where not exists (
  select 1
  from public.openers o
  where o.id = s.id
     or (o.is_public = true and lower(o.text) = lower(s.text))
)
on conflict (id) do nothing;
