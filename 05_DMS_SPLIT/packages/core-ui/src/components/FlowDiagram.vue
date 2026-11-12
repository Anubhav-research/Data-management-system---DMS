<script setup>
// The two websites, the bridge, the simulator and the five flows (split prompt §10). Inline SVG; the Mermaid
// source is shown underneath for copying into documents.
const MERMAID = `flowchart LR
  P[Prospect DMS<br/>p-api :4101] -- F1 Investor handover --> B((bridge :4104))
  B -- F1 --> I[Investor DMS<br/>i-api :4102]
  I -- F1-ack --> B -- F1-ack --> P
  I -- F2 Family log --> B -- F2 --> P
  P -- F3 Number check ask --> B
  B -- Yes/No lookup --> I
  B -- Yes/No lookup --> T[tp-sim :4103<br/>Transaction Platform SIMULATOR]
  P <-- F4 Busy blocks --> B
  I <-- F4 Busy blocks --> B
  P -. verify / registrations .-> T
  I -. profile / investments .-> T`
</script>
<template>
  <div>
    <svg viewBox="0 0 760 250" class="w-full max-w-3xl" role="img" aria-label="Diagram of the five flows between Prospect DMS and Investor DMS through the bridge">
      <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" /></marker></defs>
      <g font-family="inherit" font-size="12" fill="currentColor" class="text-ink-gray-8">
        <rect x="10" y="70" width="170" height="80" rx="8" fill="#DBEAFE" stroke="#2563EB" /><text x="95" y="102" text-anchor="middle" font-weight="600" fill="#1E3A8A">Prospect DMS</text><text x="95" y="122" text-anchor="middle" fill="#1E3A8A">p-api :4101</text>
        <rect x="580" y="70" width="170" height="80" rx="8" fill="#DCFCE7" stroke="#16A34A" /><text x="665" y="102" text-anchor="middle" font-weight="600" fill="#14532D">Investor DMS</text><text x="665" y="122" text-anchor="middle" fill="#14532D">i-api :4102</text>
        <rect x="320" y="60" width="120" height="100" rx="50" fill="#FEF3C7" stroke="#D97706" /><text x="380" y="106" text-anchor="middle" font-weight="600" fill="#78350F">bridge</text><text x="380" y="124" text-anchor="middle" fill="#78350F">:4104 · audit log</text>
        <rect x="300" y="200" width="160" height="44" rx="6" fill="#F3E8FF" stroke="#7C3AED" /><text x="380" y="220" text-anchor="middle" font-weight="600" fill="#4C1D95">tp-sim :4103</text><text x="380" y="236" text-anchor="middle" font-size="10" fill="#4C1D95">SIMULATOR – NOT A REAL SYSTEM</text>
        <g stroke="currentColor" stroke-width="1.4" fill="none" class="text-ink-gray-6">
          <path d="M180 80 L320 80" marker-end="url(#arr)" /><path d="M440 80 L580 80" marker-end="url(#arr)" />
          <path d="M580 100 L440 100" marker-end="url(#arr)" /><path d="M320 100 L180 100" marker-end="url(#arr)" />
          <path d="M180 125 L320 125" marker-end="url(#arr)" stroke-dasharray="5 3" />
          <path d="M180 145 L320 145" marker-start="url(#arr)" marker-end="url(#arr)" /><path d="M440 145 L580 145" marker-start="url(#arr)" marker-end="url(#arr)" />
          <path d="M380 160 L380 200" marker-end="url(#arr)" stroke-dasharray="5 3" />
        </g>
        <g font-size="10.5" class="text-ink-gray-7">
          <text x="250" y="74" text-anchor="middle">F1 handover</text><text x="510" y="74" text-anchor="middle">F1 handover</text>
          <text x="510" y="95" text-anchor="middle">F1-ack · F2 family log</text><text x="250" y="95" text-anchor="middle">F1-ack · F2 family log</text>
          <text x="250" y="120" text-anchor="middle">F3 number check (Yes/No)</text>
          <text x="250" y="140" text-anchor="middle">F4 busy blocks</text><text x="510" y="140" text-anchor="middle">F4 busy blocks · F3 Yes/No</text>
          <text x="440" y="185" text-anchor="start">F3 Yes/No lookup</text>
        </g>
      </g>
    </svg>
    <details class="mt-2 text-xs text-ink-gray-6"><summary class="cursor-pointer">Mermaid source</summary><pre class="mt-1 overflow-x-auto rounded-4 bg-surface-gray-2 p-2">{{ MERMAID }}</pre></details>
  </div>
</template>
