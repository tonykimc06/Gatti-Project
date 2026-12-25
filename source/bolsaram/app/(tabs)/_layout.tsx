import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: "#111111", tabBarInactiveTintColor: "#8A8A8A", tabBarStyle: { borderTopColor: "rgba(0,0,0,0.08)" } }}>
      <Tabs.Screen name="home" options={{ title: "홈" }} />
    </Tabs>
  );
}
