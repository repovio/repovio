<template>
  <tr ref="sentinel" class="h-px" aria-hidden="true" data-load-sentinel />
</template>

<script setup lang="ts">
import { useIntersectionObserver } from '@vueuse/core';
import { useTemplateRef } from 'vue';

const emit = defineEmits<{ 'load-more': [] }>();
const sentinel = useTemplateRef('sentinel');
useIntersectionObserver(
  sentinel,
  /** Request the next batch when the end of these rows enters the visible table area. */ ([entry]) => {
    if (entry?.isIntersecting && entry.target === sentinel.value) emit('load-more');
  },
  { rootMargin: '0px 0px 160px 0px' },
);
</script>
