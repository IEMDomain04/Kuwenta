import { Redirect } from 'expo-router';

// Keep existing dashboard links opening the combined Home dashboard.
export default function DashboardScreen() {
  return <Redirect href="/" />;
}
