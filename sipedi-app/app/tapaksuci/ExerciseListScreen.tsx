import React from 'react'
import { useRoute } from '@react-navigation/native'
import { useLocalSearchParams } from 'expo-router'
import ExerciseListComponent from '@/components/ui/exercise-list/ExerciseList'

type TrainingParams = {
  trainingId?: string
  programId?: string
  programScheduleId?: string
  trainingImage?: string | null
  trainingName?: string
  estimatedMinutes?: number | null
}

const ExerciseList = () => {
  const route = useRoute<any>()
  const search = useLocalSearchParams<{ id?: string | string[] }>()
  const params = (route.params ?? {}) as TrainingParams

  const rawId = params.trainingId ?? search.id
  const trainingId = Array.isArray(rawId) ? rawId[0] : rawId ?? ''

  return (
    <ExerciseListComponent
      trainingId={trainingId}
      programId={params.programId}
      programScheduleId={params.programScheduleId}
      trainingImage={params.trainingImage ?? null}
      trainingName={params.trainingName}
      estimatedMinutes={params.estimatedMinutes ?? null}
    />
  )
}

export default ExerciseList
