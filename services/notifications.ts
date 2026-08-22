import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { SQLiteDatabase } from 'expo-sqlite';

import {
  getInstallmentsForNotifications,
} from '../db/database';

import {
  scheduleInstallmentNotification,
} from './notificationScheduler';

const NOTIFICATION_CHANNEL_ID = 'debt-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(
      NOTIFICATION_CHANNEL_ID,
      {
        name: 'Recordatorios de deudas',
        importance:
          Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2563EB',
      }
    );
  }
}

export async function requestNotificationPermissions() {
  const permissions =
    await Notifications.getPermissionsAsync();

  if (permissions.granted) {
    return true;
  }

  const result =
    await Notifications.requestPermissionsAsync();

  return result.granted;
}

export async function syncDebtNotifications(
  db: SQLiteDatabase
) {
  try {
    await configureNotifications();

    const allowed =
      await requestNotificationPermissions();

    if (!allowed) {
      console.log(
        'Permisos de notificaciones no concedidos.'
      );

      return;
    }

    // Eliminamos las notificaciones programadas
    // anteriormente para evitar duplicados.
    await Notifications
      .cancelAllScheduledNotificationsAsync();

    const installments =
      await getInstallmentsForNotifications(db);

    console.log(
      `Programando ${installments.length} cuotas...`
    );

    for (const installment of installments) {
      const remainingAmount =
        installment.amount_due -
        installment.amount_paid;

      if (remainingAmount <= 0) {
        continue;
      }

      await scheduleInstallmentNotification(
        installment.id,
        installment.debt_name,
        remainingAmount,
        installment.due_date
      );
    }

    console.log(
      'Notificaciones de deudas sincronizadas.'
    );
  } catch (error) {
    console.error(
      'Error sincronizando notificaciones:',
      error
    );
  }
}