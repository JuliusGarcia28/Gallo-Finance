import { Stack, router } from 'expo-router';

import {
  useEffect,
} from 'react';

import * as Notifications from 'expo-notifications';

import {
  SQLiteProvider,
  useSQLiteContext,
} from 'expo-sqlite';

import {
  AlertProvider,
} from '../components/AlertProvider';

import {
  migrateDbIfNeeded,
} from '../db/database';

import {
  syncDebtNotifications,
} from '../services/notifications';

/**
 * Sincroniza las notificaciones cada vez que se inicia
 * el árbol principal de la aplicación.
 */
function NotificationInitializer() {
  const db = useSQLiteContext();

  useEffect(() => {
    let mounted = true;

    async function initialize() {
      if (!mounted) {
        return;
      }

      await syncDebtNotifications(db);
    }

    initialize().catch((error) => {
      console.error(
        'Error inicializando notificaciones:',
        error
      );
    });

    return () => {
      mounted = false;
    };
  }, [db]);

  return null;
}

/**
 * Observa cuando el usuario toca una notificación.
 *
 * Si la notificación contiene información de una cuota,
 * llevamos al usuario a la pantalla de deudas.
 */
function NotificationObserver() {
  useEffect(() => {
    /**
     * Caso 1:
     * La aplicación estaba cerrada y fue abierta
     * tocando una notificación.
     */
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) {
          return;
        }

        const data =
          response.notification.request.content
            .data;

        if (
          data?.type ===
          'debt_installment'
        ) {
          router.push('/debts');
        }
      })
      .catch((error) => {
        console.error(
          'Error obteniendo la última notificación:',
          error
        );
      });

    /**
     * Caso 2:
     * La aplicación estaba abierta/background y
     * el usuario toca la notificación.
     */
    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        (response) => {
          const data =
            response.notification.request
              .content.data;

          if (
            data?.type ===
            'debt_installment'
          ) {
            router.push('/debts');
          }
        }
      );

    /**
     * Caso 3:
     * La notificación llega mientras la aplicación
     * está abierta.
     */
    const receivedSubscription =
      Notifications.addNotificationReceivedListener(
        (notification) => {
          console.log(
            'Notificación recibida:',
            notification.request.content
          );
        }
      );

    return () => {
      subscription.remove();
      receivedSubscription.remove();
    };
  }, []);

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

        <NotificationObserver />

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