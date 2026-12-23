<template>
  <Card>
    <CardContent class="pt-6">
      <Alert variant="destructive">
        <AlertTitle>{{ title }}</AlertTitle>
        <AlertDescription>
          {{ description }}
        </AlertDescription>
      </Alert>

      <Button
        class="mt-4"
        :disabled="loading"
        variant="destructive"
        @click="$emit('action')"
      >
        <Icon
          :icon="icon"
          class="mr-2 h-4 w-4"
        />
        {{ buttonText }}
      </Button>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Card, CardContent } from '~/components/ui/card'
import { useDataPage } from '~/composables/useDataManagement'

defineProps<{
  title: string
  description: string
  icon: string
  buttonText: string
}>()
defineEmits<{ action: [] }>()

const { loading } = useDataPage()
</script>
