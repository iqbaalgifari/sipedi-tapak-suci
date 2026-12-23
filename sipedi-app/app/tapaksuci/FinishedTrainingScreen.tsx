import { useRoute } from '@react-navigation/native'
import FinishedTrainingList from '@/components/ui/finished-training/FinishedTrainingList'

type FinishedTrainingParams = {
  trainingId: string
}

const FinishedExercise = () => {
  const route = useRoute()
  const { trainingId } = route.params as FinishedTrainingParams

  return <FinishedTrainingList trainingId={trainingId} />
}

export default FinishedExercise
