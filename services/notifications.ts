import * as Notifications from 'expo-notifications';
import { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import {
  getInstallmentsForNotifications,
} from '../db/database';

import {
  scheduleInstallmentNotification,
} from './notificationScheduler';

export const NOTIFICATION_CHANNEL_ID =
  'debt-reminders';

/**
 * Handler global de notificaciones.
 *
 * Esto permite que una notificación también se muestre
 * cuando la aplicación está abierta.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Configura el canal de Android.
 *
 * Android 8+ utiliza canales para controlar sonido,
 * importancia y comportamiento de las notificaciones.
 */
export async function configureNotifications(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    NOTIFICATION_CHANNEL_ID,
    {
      name: 'Recordatorios de deudas',

      description:
        'Recordatorios de cuotas de deudas pendientes.',

      importance:
        Notifications.AndroidImportance.HIGH,

      vibrationPattern: [
        0,
        250,
        250,
        250,
      ],

      lightColor: '#2563EB',

      sound: 'default',

      enableVibrate: true,

      enableLights: true,

      showBadge: true,
    }
  );
}

/**
 * Solicita permiso para mostrar notificaciones.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  const permissions =
    await Notifications.getPermissionsAsync();

  /**
   * En iOS existe un estado provisional que permite
   * mostrar algunas notificaciones aunque "granted"
   * no sea true.
   */
  if (
    permissions.granted ||
    (
      Platform.OS === 'ios' &&
      permissions.ios?.status ===
        Notifications.IosAuthorizationStatus
          .PROVISIONAL
    )
  ) {
    return true;
  }

  /**
   * Si el usuario ya rechazó y el sistema no permite
   * volver a preguntar, no insistimos.
   */
  if (
    permissions.status === 'denied' &&
    permissions.canAskAgain === false
  ) {
    console.warn(
      'Las notificaciones están bloqueadas en los ajustes del dispositivo.'
    );

    return false;
  }

  const result =
    await Notifications.requestPermissionsAsync();

  if (
    result.granted ||
    (
      Platform.OS === 'ios' &&
      result.ios?.status ===
        Notifications.IosAuthorizationStatus
          .PROVISIONAL
    )
  ) {
    return true;
  }

  console.warn(
    'El usuario no concedió permisos para notificaciones.'
  );

  return false;
}

/**
 * Cancela todas las notificaciones locales que la aplicación
 * tenga programadas.
 */
export async function clearDebtNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Obtiene las notificaciones actualmente programadas.
 *
 * Esta función es útil para depuración.
 */
export async function getScheduledDebtNotifications() {
  return Notifications.getAllScheduledNotificationsAsync();
}

/**
 * Sincroniza las notificaciones de cuotas pendientes.
 *
 * Flujo:
 *
 * 1. Configurar canal Android.
 * 2. Solicitar permisos.
 * 3. Eliminar notificaciones antiguas.
 * 4. Consultar cuotas pendientes.
 * 5. Programar una notificación por cuota.
 */
export async function syncDebtNotifications(
  db: SQLiteDatabase
): Promise<void> {
  try {
    console.log(
      'Iniciando sincronización de notificaciones...'
    );

    await configureNotifications();

    const allowed =
      await requestNotificationPermissions();

    if (!allowed) {
      console.log(
        'No se sincronizaron notificaciones porque no hay permisos.'
      );

      return;
    }

    /**
     * Eliminamos las notificaciones anteriores.
     *
     * Esto evita que:
     *
     * - se dupliquen cuotas;
     * - aparezcan importes antiguos;
     * - quede programada una cuota que ya fue pagada.
     */
    await clearDebtNotifications();

    const installments =
      await getInstallmentsForNotifications(db);

    console.log(
      `Cuotas encontradas para notificaciones: ${installments.length}`
    );

    let scheduledCount = 0;

    for (const installment of installments) {
      const amountDue =
        Number(installment.amount_due) || 0;

      const amountPaid =
        Number(installment.amount_paid) || 0;

      const remainingAmount =
        Math.max(
          amountDue - amountPaid,
          0
        );

      /**
       * Si ya está completamente pagada,
       * no hacemos nada.
       */
      if (remainingAmount <= 0.000001) {
        continue;
      }

      const result =
        await scheduleInstallmentNotification(
          installment.id,
          installment.debt_name,
          remainingAmount,
          installment.due_date
        );

      if (result.scheduled) {
        scheduledCount++;
      }
    }

    console.log(
      `Notificaciones programadas: ${scheduledCount}`
    );

    /**
     * Mostramos qué quedó realmente programado.
     * Esto es muy útil para comprobar el funcionamiento
     * en desarrollo.
     */
    const scheduled =
      await getScheduledDebtNotifications();

    console.log(
      'Notificaciones actualmente programadas:',
      scheduled.map((item) => ({
        identifier:
          item.identifier,

        title:
          item.content.title,

        body:
          item.content.body,

        trigger:
          item.trigger,
      }))
    );

    console.log(
      'Notificaciones de deudas sincronizadas correctamente.'
    );
  } catch (error) {
    console.error(
      'Error sincronizando notificaciones:',
      error
    );
  }
}