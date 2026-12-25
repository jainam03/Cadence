export function RubricView() {
  const dimensions = [
    {
      index: '01',
      name: 'Clarity',
      target: 'Lead with the headline before the detail.',
      strong:
        'Crisp, direct phrasing with unambiguous ownership (“I decided…”, “I measured…”), minimal hedging, and sentences that land cleanly without looping back.',
      needsFocus:
        'Meandering openers, vague collective pronouns (“we kind of tried”), or burying the core takeaway inside background context.',
    },
    {
      index: '02',
      name: 'Structure',
      target: 'Follow a predictable arc so listeners stay oriented.',
      strong:
        'Behavioral answers cover Situation, Task, Action, and Result in balance. Technical and system design answers frame requirements, approach, trade-offs, and edge cases in sequence.',
      needsFocus:
        'Jumping straight into implementation trivia without framing constraints, or omitting the final outcome and measurable impact.',
    },
    {
      index: '03',
      name: 'Pacing',
      target: 'Sustained cadence between 125 and 155 words per minute.',
      strong:
        'Measured tempo with deliberate half-second pauses after key decisions or numbers, and fewer than 2 filler words per minute.',
      needsFocus:
        'Rushing above 175 WPM under pressure, trailing below 105 WPM with long hesitations, or leaning on “um”, “like”, or “basically” to bridge thoughts.',
    },
    {
      index: '04',
      name: 'Depth',
      target: 'Concrete trade-offs, constraints, and real evidence.',
      strong:
        'Names specific metrics, alternatives considered and rejected, failure modes, and what you would change with hindsight at the target seniority bar.',
      needsFocus:
        'Surface-level best practices without tying them to the concrete prompt, constraints, or your own engineering decisions.',
    },
  ];

  const pacingZones = [
    { range: '< 110 WPM', label: 'Measured / Slow', guidance: 'May feel hesitant; tighten transitions between points.' },
    { range: '125–155 WPM', label: 'Optimal Zone', guidance: 'Calm, persuasive, easy to take notes during.' },
    { range: '156–180 WPM', label: 'Slightly Fast', guidance: 'Pause briefly after numbers or conclusions.' },
    { range: '> 180 WPM', label: 'Rushing', guidance: 'Slow your opener and let key trade-offs breathe.' },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-10 pb-16">
      <section className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          Evaluation Rubric
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
          Every completed interview is evaluated against four calibrated dimensions combining your exact spoken transcript with live timing and filler metrics.
        </p>
      </section>

      <section className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {dimensions.map((dim) => (
          <div key={dim.name} className="grid gap-6 p-6 md:grid-cols-12">
            <div className="md:col-span-4">
              <p className="font-mono text-xs text-slate-400 tabular-nums">{dim.index}</p>
              <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                {dim.name}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{dim.target}</p>
            </div>
            <div className="space-y-3 text-sm leading-relaxed md:col-span-8">
              <p className="text-slate-800">
                <span className="font-semibold text-emerald-700">Strong: </span>
                {dim.strong}
              </p>
              <p className="text-slate-600">
                <span className="font-semibold text-amber-700">Needs Focus: </span>
                {dim.needsFocus}
              </p>
            </div>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Speaking Cadence Reference
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {pacingZones.map((zone) => (
            <div key={zone.range} className="border-t border-slate-200 pt-4">
              <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                {zone.range}
              </p>
              <p className="mt-1 text-xs font-semibold text-blue-700">{zone.label}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {zone.guidance}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
