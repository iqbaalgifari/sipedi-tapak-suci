import { View } from 'react-native'
import SettingsList from '@/components/ui/settings/SettingsList'

const SettingsScreen = () => {
  return (
    <View className='flex-1 w-full bg-white dark:bg-black'>
      <SettingsList/>
    </View>
  )
}

export default SettingsScreen