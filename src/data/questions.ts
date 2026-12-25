import type {
  CandidatePersona,
  ExperienceLevel,
  InterviewQuestion,
  InterviewTrack,
  OpportunityType,
  VoiceOption,
} from '../types';

export const STUDIO_IMAGES = {
  desk: '/src/assets/images/studio_acoustic_desk_1798189166204.jpg',
  coach: '/src/assets/images/coach_portrait_1798189164363.jpg',
} as const;

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Zephyr', label: 'Zephyr', tone: 'Warm & composed' },
  { id: 'Kore', label: 'Kore', tone: 'Crisp & direct' },
  { id: 'Charon', label: 'Charon', tone: 'Calm & baritone' },
  { id: 'Aoede', label: 'Aoede', tone: 'Expressive & encouraging' },
  { id: 'Puck', label: 'Puck', tone: 'Conversational & bright' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Analytical & steady' },
];

export const TRACK_LABELS: Record<InterviewTrack, string> = {
  behavioral: 'Behavioral',
  technical: 'Technical',
  'system-design': 'System Design',
  situational: 'Situational',
  'case-based': 'Case-Based',
  guesstimate: 'Guesstimate',
  'resume-deep-dive': 'Resume Deep-Dive',
};

export const LEVEL_LABELS: Record<ExperienceLevel, string> = {
  entry: 'Entry',
  mid: 'Mid-Level',
  senior: 'Senior',
  staff: 'Staff',
};

export const PERSONA_OPTIONS: { id: CandidatePersona; label: string }[] = [
  { id: 'undergrad', label: 'Undergraduate Student' },
  { id: 'masters', label: "Master's / Graduate Student" },
  { id: 'engineering', label: 'Engineering Student / Grad' },
  { id: 'management', label: 'Management / MBA / Business' },
  { id: 'job-switch', label: 'Working Professional (Job Switch)' },
  { id: 'career-changer', label: 'Career Transition' },
];

export const OPPORTUNITY_OPTIONS: { id: OpportunityType; label: string }[] = [
  { id: 'full-time', label: 'Full-Time Role' },
  { id: 'summer-internship', label: 'Summer Internship' },
  { id: 'internship', label: 'Internship / Co-op' },
  { id: 'rotational', label: 'Analyst / Rotational Program' },
  { id: 'research', label: 'Graduate / Research Role' },
];

export const CURATED_QUESTIONS: InterviewQuestion[] = [
  // Behavioral
  {
    id: 'beh-conflict',
    track: 'behavioral',
    level: 'mid',
    category: 'Collaboration',
    title: 'Resolving a Technical Disagreement',
    prompt:
      'Tell me about a time you disagreed with a teammate or manager on an important decision. How did you handle it, and what happened?',
    framework: 'STAR Method',
    targetSeconds: 150,
    rubricCues: [
      'Clarify the stakes and differing viewpoints objectively',
      'Highlight your personal actions rather than only team actions',
      'Show how data, prototypes, or active listening moved the decision',
      'Close with a measurable outcome and what you learned',
    ],
    followUpIdeas: [
      'What would you do differently if that disagreement happened again?',
      'How did the relationship with that colleague evolve afterward?',
    ],
  },
  {
    id: 'beh-ambiguity',
    track: 'behavioral',
    level: 'senior',
    category: 'Execution',
    title: 'Leading Through Ambiguity',
    prompt:
      'Describe a project where the goals or requirements were unclear when you started. How did you create alignment and deliver?',
    framework: 'STAR Method',
    targetSeconds: 165,
    rubricCues: [
      'Define the exact source of ambiguity and constraints',
      'Explain how you prioritized decisions and surfaced risks early',
      'Detail stakeholder alignment without waiting for top-down certainty',
      'Quantify the shipped result or reduced uncertainty',
    ],
    followUpIdeas: [
      'Which assumption turned out to be wrong, and how did you adapt?',
      'How did you decide what was out of scope?',
    ],
  },
  {
    id: 'beh-failure',
    track: 'behavioral',
    level: 'mid',
    category: 'Ownership',
    title: 'Owning a Costly Mistake',
    prompt:
      'Walk me through a time something went wrong because of a decision you made. How did you recover and prevent it from happening again?',
    framework: 'STAR Method',
    targetSeconds: 150,
    rubricCues: [
      'Take direct ownership without blaming others or circumstances',
      'Describe the immediate containment or communication steps',
      'Show the systemic fix (process, monitoring, guardrail) put in place',
      'Keep pacing calm and reflective throughout',
    ],
    followUpIdeas: [
      'How quickly did you surface the issue to stakeholders?',
      'How did you verify the preventive guardrail actually worked?',
    ],
  },
  {
    id: 'beh-influence',
    track: 'behavioral',
    level: 'staff',
    category: 'Leadership',
    title: 'Influencing Without Authority',
    prompt:
      'Tell me about a time you convinced another team to adopt a change or shift priorities when they did not report to you.',
    framework: 'STAR Method',
    targetSeconds: 180,
    rubricCues: [
      'Articulate the other team’s incentives and real concerns',
      'Explain the evidence or narrative that earned buy-in',
      'Note trade-offs you negotiated rather than forcing compliance',
      'Measure organizational impact beyond your own team',
    ],
    followUpIdeas: [
      'Who was the strongest skeptic, and what finally shifted their mind?',
    ],
  },
  {
    id: 'beh-deadline',
    track: 'behavioral',
    level: 'entry',
    category: 'Prioritization',
    title: 'Handling a Tight Deadline',
    prompt:
      'Give me an example of a time you had too much work and not enough time. How did you prioritize what got done first?',
    framework: 'STAR Method',
    targetSeconds: 120,
    rubricCues: [
      'Share the specific competing tasks and deadline pressure',
      'Explain the rubric used to rank urgency versus impact',
      'Note how you communicated trade-offs early',
      'Share the clear end result',
    ],
    followUpIdeas: [
      'What did you deliberately drop or defer?',
    ],
  },
  {
    id: 'beh-mentorship',
    track: 'behavioral',
    level: 'senior',
    category: 'Growth',
    title: 'Coaching a Struggling Teammate',
    prompt:
      'Tell me about a time you helped a colleague grow through a difficult skill gap or performance challenge.',
    framework: 'STAR Method',
    targetSeconds: 150,
    rubricCues: [
      'Show empathy paired with clear, specific expectations',
      'Describe concrete feedback moments and practice scaffolding',
      'Balance autonomy with timely check-ins',
      'Share concrete evidence of growth over time',
    ],
    followUpIdeas: [
      'How did you adapt your coaching style to what they needed?',
    ],
  },

  // Technical
  {
    id: 'tech-react-perf',
    track: 'technical',
    level: 'mid',
    category: 'Frontend',
    title: 'Diagnosing a Slow Web Interface',
    prompt:
      'A dashboard page takes four seconds to become interactive and drops frames when filtering a large table. How do you investigate and fix it?',
    framework: 'Diagnose → Fix → Verify',
    targetSeconds: 165,
    rubricCues: [
      'Separate initial load latency from runtime rendering bottlenecks',
      'Name concrete profiling tools (Performance panel, Profiler, Web Vitals)',
      'Propose targeted fixes (virtualization, memoization, code-splitting, debouncing)',
      'Explain how you prevent regressions in CI',
    ],
    followUpIdeas: [
      'When can adding memoization actually hurt performance?',
      'How would you decide between client filtering and server pagination?',
    ],
  },
  {
    id: 'tech-api-retry',
    track: 'technical',
    level: 'mid',
    category: 'Backend',
    title: 'Designing Safe Retries and Idempotency',
    prompt:
      'A payment service experiences intermittent network timeouts. How do you make retries safe so customers are never charged twice?',
    framework: 'Problem → Mechanism → Edge Cases',
    targetSeconds: 165,
    rubricCues: [
      'Define idempotency keys and server-side deduplication storage',
      'Cover exponential backoff with jitter and retry budgets',
      'Address partial failures and ambiguous timeout responses',
      'Explain atomic database constraints or transaction handling',
    ],
    followUpIdeas: [
      'How long should you retain idempotency keys?',
      'What happens when two identical requests arrive simultaneously?',
    ],
  },
  {
    id: 'tech-caching',
    track: 'technical',
    level: 'senior',
    category: 'Data Systems',
    title: 'Handling Cache Invalidation & Stampedes',
    prompt:
      'Your read-heavy API sits behind Redis, and every hour when a popular cache key expires, database CPU spikes to 100%. How do you explain and fix this?',
    framework: 'Root Cause → Mitigation → Trade-offs',
    targetSeconds: 165,
    rubricCues: [
      'Diagnose cache stampede / thundering herd accurately',
      'Compare request coalescing, staggered TTL jitter, and stale-while-revalidate',
      'Discuss read consistency trade-offs clearly',
      'Mention fallback protection like circuit breakers or rate limiting',
    ],
    followUpIdeas: [
      'What if the underlying data changes abruptly before the TTL ends?',
    ],
  },
  {
    id: 'tech-lru',
    track: 'technical',
    level: 'entry',
    category: 'Algorithms',
    title: 'Explaining an LRU Cache Out Loud',
    prompt:
      'Walk me through how you would design an LRU cache with constant-time get and put operations, and talk through the edge cases.',
    framework: 'Data Structures → Operations → Complexity',
    targetSeconds: 150,
    rubricCues: [
      'Combine a hash map with a doubly linked list clearly',
      'Explain pointer updates on hit, miss, and capacity eviction',
      'Verify O(1) time and O(capacity) space complexity',
      'Catch edge cases like capacity 0 or 1 and updating existing keys',
    ],
    followUpIdeas: [
      'How would you make this thread-safe in a concurrent server?',
    ],
  },
  {
    id: 'tech-db-index',
    track: 'technical',
    level: 'senior',
    category: 'Databases',
    title: 'Slow Multi-Column SQL Queries',
    prompt:
      'A Postgres table with 80 million rows suddenly slows down on a query filtering by status, tenant ID, and created timestamp. Walk me through how you optimize it.',
    framework: 'Measure → Index Strategy → Trade-offs',
    targetSeconds: 165,
    rubricCues: [
      'Start with EXPLAIN ANALYZE before changing schemas',
      'Reason about composite index column ordering and selectivity',
      'Discuss write amplification and partial indexes',
      'Consider pagination strategy (keyset vs. offset)',
    ],
    followUpIdeas: [
      'Why might Postgres still choose a sequential scan even with an index?',
    ],
  },
  {
    id: 'tech-outage',
    track: 'technical',
    level: 'staff',
    category: 'Reliability',
    title: 'Triaging a Silent Production Regression',
    prompt:
      'Error rates look normal, CPU is flat, yet checkout conversion dropped 18% after today’s deploy. How do you narrow down the root cause in 15 minutes?',
    framework: 'Hypothesize → Isolate → Mitigate',
    targetSeconds: 180,
    rubricCues: [
      'Check rollout blast radius, cohort segments, and client telemetry',
      'Prioritize fast rollback or feature-flag mitigation before deep debugging',
      'Form falsifiable hypotheses across client, API, and third-party dependencies',
      'Communicate crisp incident updates calmly',
    ],
    followUpIdeas: [
      'What instrumentation would you add so this is caught in two minutes next time?',
    ],
  },

  // System Design
  {
    id: 'sys-notifications',
    track: 'system-design',
    level: 'mid',
    category: 'Messaging',
    title: 'Multi-Channel Notification Service',
    prompt:
      'Design a notification system that sends emails, push alerts, and SMS messages reliably for 10 million daily users, respecting quiet hours and preferences.',
    framework: 'Scope → Architecture → Reliability',
    targetSeconds: 210,
    rubricCues: [
      'Separate urgent transactional messages from batched marketing traffic',
      'Include async queues, provider adapters, and dead-letter handling',
      'Address user preferences, rate limits, and deduplication',
      'Discuss delivery tracking and graceful provider failover',
    ],
    followUpIdeas: [
      'How do you prevent flooding a user if an upstream event fires ten times?',
    ],
  },
  {
    id: 'sys-ratelimit',
    track: 'system-design',
    level: 'senior',
    category: 'Infrastructure',
    title: 'Distributed API Rate Limiter',
    prompt:
      'How would you design a distributed rate limiter across multiple API gateway regions without adding noticeable latency to every request?',
    framework: 'Requirements → Algorithm → Trade-offs',
    targetSeconds: 210,
    rubricCues: [
      'Compare token bucket, leaky bucket, and sliding window counters',
      'Address atomic updates and multi-region synchronization latency',
      'Decide explicitly between fail-open and fail-closed behavior',
      'Cover client headers (429, Retry-After) and hot-key mitigation',
    ],
    followUpIdeas: [
      'What breaks first if one tenant generates 50,000 requests per second?',
    ],
  },
  {
    id: 'sys-collab-doc',
    track: 'system-design',
    level: 'staff',
    category: 'Real-Time',
    title: 'Real-Time Collaborative Notes',
    prompt:
      'Design the high-level architecture for a real-time collaborative document editor supporting live presence, offline edits, and instant sync.',
    framework: 'Sync Model → Storage → Scale',
    targetSeconds: 240,
    rubricCues: [
      'Evaluate OT versus CRDT trade-offs clearly',
      'Design WebSocket gateway routing and document room ownership',
      'Plan snapshot compaction plus incremental operation logs',
      'Explain reconnection, conflict resolution, and permission checks',
    ],
    followUpIdeas: [
      'How would you handle undo/redo when two users edit the same paragraph?',
    ],
  },
  {
    id: 'sys-url-short',
    track: 'system-design',
    level: 'entry',
    category: 'Core Services',
    title: 'URL Shortener with Click Analytics',
    prompt:
      'Walk me through designing a URL shortener that handles heavy redirect traffic and records basic click counts without slowing down redirects.',
    framework: 'Scope → Read/Write Path → Scale',
    targetSeconds: 180,
    rubricCues: [
      'Estimate read-to-write asymmetry clearly',
      'Explain short-code generation, collisions, and redirect status codes',
      'Keep redirects fast with caching and async analytics ingestion',
      'Identify basic abuse/security considerations',
    ],
    followUpIdeas: [
      'Why might you choose 302 over 301 when click analytics matter?',
    ],
  },

  // Situational
  {
    id: 'sit-stakeholder-scope',
    track: 'situational',
    level: 'entry',
    category: 'Judgment',
    title: 'Handling a Last-Minute Scope Shift',
    prompt:
      'Two days before a major presentation or internship demo, your stakeholder asks for an extra feature that would delay the rest of the project. How would you respond?',
    framework: 'Assess → Negotiate → Commit',
    targetSeconds: 135,
    rubricCues: [
      'Clarify the goal behind the last-minute request first',
      'Lay out clear trade-offs on quality, timeline, and scope',
      'Propose a concrete option (phased follow-up or slim MVP)',
      'Confirm alignment in writing without sounding defensive',
    ],
    followUpIdeas: [
      'What if the stakeholder insists everything is equally urgent?',
    ],
  },

  // Case-Based
  {
    id: 'case-retention-drop',
    track: 'case-based',
    level: 'mid',
    category: 'Strategy',
    title: 'Diagnosing a Subscription Churn Spike',
    prompt:
      'A B2C study app sees monthly renewals drop by 12% over the past quarter even though new sign-ups are steady. How would you structure your investigation and recommendations?',
    framework: 'Clarify → Segment → Hypothesize → Recommend',
    targetSeconds: 180,
    rubricCues: [
      'Segment the drop by cohort, plan, platform, and geography',
      'Separate voluntary churn from payment failures',
      'Test product, pricing, and competitor hypotheses systematically',
      'Prioritize one quick win and one longer-term experiment',
    ],
    followUpIdeas: [
      'Which single metric would you inspect first if you only had five minutes?',
    ],
  },

  // Guesstimate
  {
    id: 'guess-campus-coffee',
    track: 'guesstimate',
    level: 'entry',
    category: 'Market Sizing',
    title: 'Estimating Daily Campus Coffee Sales',
    prompt:
      'Estimate how many cups of coffee are sold on a large university campus of 25,000 students on a typical weekday. Talk through your assumptions clearly.',
    framework: 'Top-Down Scope → Assumptions → Sanity Check',
    targetSeconds: 150,
    rubricCues: [
      'State clear population segments (students, faculty, staff)',
      'Walk through reasonable purchase frequency and seasonality assumptions',
      'Keep arithmetic clean, round sensibly, and narrate out loud',
      'Sanity-check the final figure against shop capacity or lines',
    ],
    followUpIdeas: [
      'How would your estimate shift during finals week versus summer break?',
    ],
  },
];
