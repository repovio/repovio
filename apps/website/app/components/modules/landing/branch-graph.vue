<template>
  <div>
    <ul class="grid grid-cols-4 text-sm font-medium text-highlighted" dir="ltr">
      <li v-for="provider in providers" :key="provider" class="text-center">
        {{ provider }}
      </li>
    </ul>
    <svg class="branch-graph mt-3" viewBox="0 0 480 300" aria-hidden="true">
      <path
        v-for="(lane, index) in lanes"
        :key="lane.path"
        class="branch-lane"
        pathLength="1"
        :class="lane.state"
        :d="lane.path"
        :style="{ '--branch-delay': `${index * 120}ms` }"
      />
      <circle
        v-for="node in nodes"
        :key="`${node.x}-${node.y}`"
        class="branch-node"
        r="9"
        :class="node.state"
        :cx="node.x"
        :cy="node.y"
      />
    </svg>
  </div>
</template>

<script setup lang="ts">
const providers = ['GitHub', 'GitLab', 'Forgejo', 'Gitea'];
/** Lane starts match the centers of the four provider columns; every branch joins the second lane. */
const lanes = [
  { path: 'M180 10V240' },
  { path: 'M60 10V60C60 110 180 90 180 140' },
  { path: 'M300 10V110C300 160 180 140 180 190' },
  { path: 'M420 10V150C420 220 180 180 180 240' },
  { path: 'M180 240V300', state: 'branch-tip' },
];
const nodes = [
  { x: 60, y: 10 },
  { x: 180, y: 10 },
  { x: 300, y: 10 },
  { x: 420, y: 10 },
  { x: 180, y: 64 },
  { x: 300, y: 72, state: 'branch-node-failed' },
  { x: 420, y: 58 },
  { x: 420, y: 118, state: 'branch-node-waiting' },
  { x: 180, y: 140 },
  { x: 180, y: 190 },
  { x: 180, y: 240, state: 'branch-tip' },
];
</script>
