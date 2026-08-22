import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const NOTIFICATION_CHANNEL_ID = 'debt-reminders';

// Convierte YYYY-MM-DD a una fecha local
function createLocalNotificationDate(
  dateString: string
): Date {
  const [year, month, day] = dateString
    .split('-')
    .map(Number);

  const date = new Date(
    year,
    month - 1,
    day,
    9,
    0,
    0,
    0
  );

  return date;
}

/**
 * Programa una notificación para una cuota.
 */
export async function scheduleInstallmentNotification(
  installmentId: number,
  debtName: string,
  amountRemaining: number,
  dueDate: string
) {
  const notificationDate =
    createLocalNotificationDate(dueDate);

  // Si la fecha ya pasó, no programamos nada.
  if (notificationDate.getTime() <= Date.now()) {
    return null;
  }

  const amount = Number(amountRemaining);

  const formattedAmount =
    amount.toLocaleString('es-MX', {
      style: 'currency',
      currency: 'MXN',
    });

  const notificationId =
    await Notifications.scheduleNotificationAsync({
      identifier: `debt-installment-${installmentId}`,
      content: {
        title: '💳 Pago de deuda pendiente',
        body: `La cuota de "${debtName}" por ${formattedAmount} vence hoy.`,
        data: {
          type: 'debt_installment',
          installmentId,
          debtName,
          dueDate,
        },
        sound: 'default',
        ...(Platform.OS === 'android'
          ? {
              channelId: NOTIFICATION_CHANNEL_ID,
            }
          : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: notificationDate,
      },
    });

  return notificationId;
}