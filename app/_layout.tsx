import { Stack } from 'expo-router';

import { useEffect } from 'react';

import {
  SQLiteProvider,
  useSQLiteContext,
} from 'expo-sqlite';

import { AlertProvider } from '../components/AlertProvider';

import { migrateDbIfNeeded } from '../db/database';

import {
  syncDebtNotifications,
} from '../services/notifications';

function NotificationInitializer() {
  const db = useSQLiteContext();

  useEffect(() => {
    syncDebtNotifications(db).catch(
      (error) => {
        console.error(
          'Error sincronizando notificaciones:',
          error
        );
      }
    );
  }, [db]);

  return null;
}

export default function RootLayout() {
  return (
    <SQLiteProvider
      databaseName="finanzas.db"
      onInit={migrateDbIfNeeded}
    >
      <AlertProvider>
        <NotificationInitializer />

        <Stack
          screenOptions={{
            headerShown: false,

            contentStyle: {
              backgroundColor:
                '#F8FAFC',
            },
          }}
        />
      </AlertProvider>
    </SQLiteProvider>
  );
}