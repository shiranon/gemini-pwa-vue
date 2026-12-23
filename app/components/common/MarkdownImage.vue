<template>
  <!-- 枠とキャプションの見た目は prism.css の .markdown-body figure で指定している -->
  <figure class="message-image">
    <img
      class="rounded-[inherit]"
      :src="src"
      :alt="alt"
      :title="title ?? undefined"
      loading="lazy"
      decoding="async"
    />
    <figcaption
      v-if="title"
      class="message-image__caption"
    >
      {{ title }}
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
defineProps<{
  src: string
  alt: string
  title: string | null
}>()
</script>
