import React from 'react';
import { TouchableOpacity, Text, StyleSheet, Platform, useColorScheme, ViewStyle } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';

type RouteName = 'index' | 'programs' | 'report' | 'settings';

export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colorScheme = useColorScheme();

  const icons: Record<RouteName, (props: any) => JSX.Element> = {
    index: (props) => <Ionicons name='home' size={22} {...props} />,
    programs: (props) => <Ionicons name='book' size={22} {...props} />,
    report: (props) => <Ionicons name='bar-chart' size={22} {...props} />,
    settings: (props) => <Ionicons name='settings' size={22} {...props} />,
  };

  const containerStyle: ViewStyle = {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    backgroundColor: colorScheme === "dark" ? "#0a0a0a76" : "#ffffff67",
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 4,
    justifyContent: 'space-around',
    shadowColor: colorScheme === "dark" ? '#353535' : "#888",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 100,
    overflow: 'hidden',
  };

  return (
    <BlurView intensity={90} tint={colorScheme === "dark" ? "systemChromeMaterialDark" : "systemChromeMaterialLight"} style={containerStyle}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label =
          typeof options.tabBarLabel === 'string'
            ? options.tabBarLabel
            : typeof options.title === 'string'
            ? options.title
            : route.name;

        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };

        const renderIcon = icons[route.name as RouteName] ?? icons.index;

        return (
          <TouchableOpacity
            key={index}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            onPress={onPress}
            style={styles.tab}
          >
            {renderIcon({
              color: isFocused ? (colorScheme === "dark" ? "white" : "black") : "gray",
            })}
            <Text
              numberOfLines={1}
              style={{
                color: isFocused ? (colorScheme === "dark" ? "white" : "black") : "gray",
                fontSize: 12,
                fontFamily: isFocused ? "Jost-Bold" : "Jost",
              }}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Platform.OS === 'android' ? 10 : 14,
    gap: 2.5,
  },
});
