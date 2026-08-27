import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const NOTIFICATION_CHANNEL_ID = 'debt-reminders';

const NOTIFICATION_HOUR = 9;
const NOTIFICATION_MINUTE = 0;

type ScheduleResult =
  | {
      scheduled: true;
      notificationId: string;
      date: Date;
    }
  | {
      scheduled: false;
      reason: 'invalid_date' | 'already_paid' | 'past';
    };

/**
 * Convierte una fecha YYYY-MM-DD en una fecha local.
 *
 * IMPORTANTE:
 * No usamos new Date('YYYY-MM-DD') porque JavaScript puede
 * interpretarla como UTC y provocar desplazamientos de zona horaria.
 */
function createLocalNotificationDate(
  dateString: string
): Date | null {
  if (!dateString) {
    return null;
  }

  const parts = dateString.split('-');

  if (parts.length !== 3) {
    return null;
  }

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return null;
  }

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(
    year,
    month - 1,
    day,
    NOTIFICATION_HOUR,
    NOTIFICATION_MINUTE,
    0,
    0
  );

  /**
   * Validamos que Date no haya corregido silenciosamente
   * una fecha inválida.
   */
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Genera un identificador estable para una cuota.
 */
export function getInstallmentNotificationIdentifier(
  installmentId: number
): string {
  return `debt-installment-${installmentId}`;
}

/**
 * Programa una notificación para una cuota.
 *
 * La notificación normalmente se programa para las 09:00
 * del día de vencimiento.
 *
 * Si el usuario abre la aplicación el mismo día después
 * de las 09:00, se genera una notificación inmediata para
 * que no pierda el recordatorio.
 */
export async function scheduleInstallmentNotification(
  installmentId: number,
  debtName: string,
  amountRemaining: number,
  dueDate: string
): Promise<ScheduleResult> {
  const amount = Number(amountRemaining);

  if (
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return {
      scheduled: false,
      reason: 'already_paid',
    };
  }

  const notificationDate =
    createLocalNotificationDate(dueDate);

  if (!notificationDate) {
    console.warn(
      `Fecha de vencimiento inválida para la cuota ${installmentId}:`,
      dueDate
    );

    return {
      scheduled: false,
      reason: 'invalid_date',
    };
  }

  const now = Date.now();

  /**
   * Si la fecha de vencimiento es futura, programamos
   * la notificación para las 09:00.
   */
  if (notificationDate.getTime() > now) {
    const formattedAmount =
      amount.toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN',
      });

    const notificationId =
      await Notifications.scheduleNotificationAsync({
        identifier:
          getInstallmentNotificationIdentifier(
            installmentId
          ),

        content: {
          title: '💳 Pago de deuda pendiente',

          body:
            `La cuota de "${debtName}" ` +
            `por ${formattedAmount} vence hoy.`,

          data: {
            type: 'debt_installment',
            installmentId,
            debtName,
            dueDate,
          },

          sound: 'default',

          ...(Platform.OS === 'android'
            ? {
                channelId:
                  NOTIFICATION_CHANNEL_ID,
              }
            : {}),
        },

        trigger: {
          type:
            Notifications.SchedulableTriggerInputTypes
              .DATE,

          date: notificationDate,

          ...(Platform.OS === 'android'
            ? {
                channelId:
                  NOTIFICATION_CHANNEL_ID,
              }
            : {}),
        },
      });

    console.log(
      'Notificación programada:',
      {
        installmentId,
        notificationId,
        dueDate,
        notificationDate:
          notificationDate.toString(),
      }
    );

    return {
      scheduled: true,
      notificationId,
      date: notificationDate,
    };
  }

  /**
   * Si la cuota vence hoy pero ya pasó la hora de
   * notificación, NO la ignoramos.
   *
   * La mostramos inmediatamente.
   */
  const dueDateOnly = createLocalNotificationDate(
    dueDate
  );

  if (dueDateOnly) {
    const today = new Date();

    const sameDay =
      today.getFullYear() ===
        dueDateOnly.getFullYear() &&
      today.getMonth() ===
        dueDateOnly.getMonth() &&
      today.getDate() ===
        dueDateOnly.getDate();

    if (sameDay) {
      const formattedAmount =
        amount.toLocaleString('es-MX', {
          style: 'currency',
          currency: 'MXN',
        });

      const notificationId =
        await Notifications.scheduleNotificationAsync({
          identifier:
            getInstallmentNotificationIdentifier(
              installmentId
            ),

          content: {
            title:
              '⚠️ Pago de deuda pendiente',

            body:
              `La cuota de "${debtName}" ` +
              `por ${formattedAmount} vence hoy.`,

            data: {
              type: 'debt_installment',
              installmentId,
              debtName,
              dueDate,
              immediate: true,
            },

            sound: 'default',

            ...(Platform.OS === 'android'
              ? {
                  channelId:
                    NOTIFICATION_CHANNEL_ID,
                }
              : {}),
          },

          trigger: null,
        });

      console.log(
        'Notificación inmediata creada para cuota venciendo hoy:',
        {
          installmentId,
          notificationId,
          dueDate,
        }
      );

      return {
        scheduled: true,
        notificationId,
        date: new Date(),
      };
    }
  }

  return {
    scheduled: false,
    reason: 'past',
  };
}