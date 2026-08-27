import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';

import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';

import {
  createDebt,
  getDebtInstallments,
  getDebtPayments,
  getDebtsWithSummary,
  payDebt,
} from '../db/database';

import { useAppAlert } from '../components/AlertProvider';

import {
  syncDebtNotifications,
} from '../services/notifications';

const money = (value: number) =>
  Number(value || 0).toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
  });

type Debt = {
  id: number;
  name: string;
  creditor: string;
  initial_amount: number;
  current_balance: number;
  interest_rate: number;
  due_date: string | null;
  created_at: string;

  total_installments?: number;
  paid_installments?: number;
  pending_installments?: number;
  overdue_installments?: number;
  total_installments_amount?: number;
  total_installments_paid?: number;
};

type Installment = {
  id: number;
  debt_id: number;
  installment_number: number;
  due_date: string;
  amount_due: number;
  principal_amount: number;
  interest_amount: number;
  amount_paid: number;
  status: string;
  paid_at: string | null;
};

type DebtPayment = {
  id: number;
  debt_id: number;
  amount: number;
  date: string;
  note: string;
};

export default function DebtsScreen() {
  const db = useSQLiteContext();

  const {
    success,
    warning,
    error,
  } = useAppAlert();

  const [debts, setDebts] = useState<Debt[]>([]);

  const [name, setName] = useState('');
  const [creditor, setCreditor] = useState('');
  const [amount, setAmount] = useState('');
  const [interest, setInterest] = useState('');
  const [months, setMonths] = useState('1');

  const [dueDate, setDueDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [loading, setLoading] = useState(false);

  const [paymentModalVisible, setPaymentModalVisible] =
    useState(false);

  const [selectedDebt, setSelectedDebt] =
    useState<Debt | null>(null);

  const [paymentAmount, setPaymentAmount] =
    useState('');

  const [paymentNote, setPaymentNote] =
    useState('Pago registrado desde la aplicación');

  const [paymentLoading, setPaymentLoading] =
    useState(false);

  const [installmentsModalVisible, setInstallmentsModalVisible] =
    useState(false);

  const [selectedInstallments, setSelectedInstallments] =
    useState<Installment[]>([]);

  const [selectedDebtForInstallments, setSelectedDebtForInstallments] =
    useState<Debt | null>(null);

  const [paymentsModalVisible, setPaymentsModalVisible] =
    useState(false);

  const [selectedPayments, setSelectedPayments] =
    useState<DebtPayment[]>([]);

  const [selectedDebtForPayments, setSelectedDebtForPayments] =
    useState<Debt | null>(null);

  const load = useCallback(async () => {
    try {
      const rows = await getDebtsWithSummary(db);

      setDebts(rows as Debt[]);
    } catch (error) {
      console.error(
        'Error cargando deudas:',
        error
      );

      errorAlert(
        'No fue posible cargar las deudas',
        'Ocurrió un problema al consultar la base de datos.'
      );
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const errorAlert = (
    title: string,
    message: string
  ) => {
    error(title, message);
  };

  const saveDebt = async () => {
    if (loading) {
      return;
    }

    const cleanName = name.trim();
    const cleanCreditor = creditor.trim();

    const numericAmount = Number(
      amount.replace(',', '.')
    );

    const numericInterest = Number(
      interest.replace(',', '.') || 0
    );

    const numericMonths = Number(
      months.replace(',', '.') || 1
    );

    if (!cleanName || !cleanCreditor) {
      warning(
        'Faltan datos',
        'Escribe el nombre de la deuda y el acreedor.'
      );

      return;
    }

    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      warning(
        'Cantidad inválida',
        'Escribe una cantidad válida.'
      );

      return;
    }

    if (
      !Number.isFinite(numericInterest) ||
      numericInterest < 0
    ) {
      warning(
        'Interés inválido',
        'Escribe un interés válido.'
      );

      return;
    }

    if (
      !Number.isFinite(numericMonths) ||
      numericMonths <= 0
    ) {
      warning(
        'Número de cuotas inválido',
        'Escribe un número de meses válido.'
      );

      return;
    }

    const totalMonths = Math.floor(
      numericMonths
    );

    if (totalMonths < 1) {
      warning(
        'Número de cuotas inválido',
        'La deuda debe tener al menos una cuota.'
      );

      return;
    }

    try {
      setLoading(true);

      await createDebt(db, {
        name: cleanName,
        creditor: cleanCreditor,
        initialAmount: numericAmount,
        interestRate: numericInterest,
        dueDate,
        months: totalMonths,
      });

      setName('');
      setCreditor('');
      setAmount('');
      setInterest('');
      setMonths('1');
      setDueDate('');

      await load();

      await syncDebtNotifications(db);

      success(
        'Deuda creada',
        `La deuda fue registrada con ${totalMonths} ${
          totalMonths === 1 ? 'cuota' : 'cuotas'
        }.`
      );
    } catch (error) {
      console.error(
        'Error creando deuda:',
        error
      );

      errorAlert(
        'No fue posible registrar la deuda',
        'Ocurrió un error al guardar la deuda. Inténtalo nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const openPaymentModal = (debt: Debt) => {
    if (debt.current_balance <= 0) {
      warning(
        'Deuda liquidada',
        'Esta deuda ya no tiene saldo pendiente.'
      );

      return;
    }

    setSelectedDebt(debt);
    setPaymentAmount('');
    setPaymentNote(
      'Pago registrado desde la aplicación'
    );
    setPaymentModalVisible(true);
  };

  const closePaymentModal = () => {
    if (paymentLoading) {
      return;
    }

    setPaymentModalVisible(false);
    setSelectedDebt(null);
    setPaymentAmount('');
    setPaymentNote(
      'Pago registrado desde la aplicación'
    );
  };

  const registerPayment = async () => {
    if (paymentLoading) {
      return;
    }

    if (!selectedDebt) {
      return;
    }

    const numericPayment = Number(
      paymentAmount.replace(',', '.')
    );

    if (
      !Number.isFinite(numericPayment) ||
      numericPayment <= 0
    ) {
      warning(
        'Pago inválido',
        'Introduce un importe válido.'
      );

      return;
    }

    if (
      numericPayment >
      selectedDebt.current_balance + 0.000001
    ) {
      warning(
        'Pago inválido',
        `El pago no puede ser mayor al saldo actual de ${money(
          selectedDebt.current_balance
        )}.`
      );

      return;
    }

    try {
      setPaymentLoading(true);

      await payDebt(
        db,
        selectedDebt.id,
        numericPayment,
        paymentNote.trim() ||
          'Pago registrado desde la aplicación'
      );

      setPaymentModalVisible(false);

      setSelectedDebt(null);

      setPaymentAmount('');

      setPaymentNote(
        'Pago registrado desde la aplicación'
      );

      await load();

      await syncDebtNotifications(db);

      success(
        'Pago registrado',
        `Se registró un pago de ${money(
          numericPayment
        )}.`
      );
    } catch (error: any) {
      console.error(
        'Error registrando pago:',
        error
      );

      errorAlert(
        'Error al registrar pago',
        error?.message ||
          'No fue posible registrar el pago.'
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleDateChange = (
    event: any,
    selectedDate?: Date
  ) => {
    setShowDatePicker(false);

    if (selectedDate) {
      const year =
        selectedDate.getFullYear();

      const month = String(
        selectedDate.getMonth() + 1
      ).padStart(2, '0');

      const day = String(
        selectedDate.getDate()
      ).padStart(2, '0');

      setDueDate(
        `${year}-${month}-${day}`
      );
    }
  };

  const openInstallments = async (
    debt: Debt
  ) => {
    try {
      const rows =
        await getDebtInstallments(
          db,
          debt.id
        );

      setSelectedDebtForInstallments(
        debt
      );

      setSelectedInstallments(
        rows as Installment[]
      );

      setInstallmentsModalVisible(true);
    } catch (error) {
      console.error(
        'Error cargando cuotas:',
        error
      );

      errorAlert(
        'No fue posible cargar las cuotas',
        'Ocurrió un problema al consultar las cuotas de esta deuda.'
      );
    }
  };

  const closeInstallments = () => {
    setInstallmentsModalVisible(false);

    setSelectedInstallments([]);

    setSelectedDebtForInstallments(
      null
    );
  };

  const openPayments = async (
    debt: Debt
  ) => {
    try {
      const rows =
        await getDebtPayments(
          db,
          debt.id
        );

      setSelectedDebtForPayments(
        debt
      );

      setSelectedPayments(
        rows as DebtPayment[]
      );

      setPaymentsModalVisible(true);
    } catch (error) {
      console.error(
        'Error cargando pagos:',
        error
      );

      errorAlert(
        'No fue posible cargar los pagos',
        'Ocurrió un problema al consultar el historial de pagos.'
      );
    }
  };

  const closePayments = () => {
    setPaymentsModalVisible(false);

    setSelectedPayments([]);

    setSelectedDebtForPayments(
      null
    );
  };

  const getInstallmentStatusText = (
    status: string
  ) => {
    switch (status) {
      case 'paid':
        return 'Pagada';

      case 'partial':
        return 'Pago parcial';

      case 'overdue':
        return 'Vencida';

      default:
        return 'Pendiente';
    }
  };

  const getInstallmentStatusColor = (
    status: string
  ) => {
    switch (status) {
      case 'paid':
        return '#16A34A';

      case 'partial':
        return '#F59E0B';

      case 'overdue':
        return '#DC2626';

      default:
        return '#64748B';
    }
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={
          styles.content
        }
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>
            ‹
          </Text>

          <Text style={styles.backText}>
            Volver
          </Text>
        </TouchableOpacity>

        <Text style={styles.title}>
          Deudas
        </Text>

        <Text style={styles.subtitle}>
          Controla préstamos, tarjetas y
          otros compromisos.
        </Text>

        <Text style={styles.label}>
          Nombre
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ej. Tarjeta Visa"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>
          Acreedor
        </Text>

        <TextInput
          value={creditor}
          onChangeText={setCreditor}
          placeholder="Ej. Banco"
          placeholderTextColor="#94A3B8"
          style={styles.input}
        />

        <Text style={styles.label}>
          Importe inicial
        </Text>

        <TextInput
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          placeholderTextColor="#94A3B8"
          keyboardType="decimal-pad"
          style={styles.input}
        />

        <Text style={styles.label}>
          Interés anual %
        </Text>

        <TextInput
          value={interest}
          onChangeText={setInterest}
          placeholder="0"
          placeholderTextColor="#94A3B8"
          keyboardType="decimal-pad"
          style={styles.input}
        />

        <Text style={styles.label}>
          Número de cuotas
        </Text>

        <TextInput
          value={months}
          onChangeText={setMonths}
          placeholder="1"
          placeholderTextColor="#94A3B8"
          keyboardType="number-pad"
          style={styles.input}
        />

        <Text style={styles.helperText}>
          Las cuotas se generarán automáticamente
          a partir de la fecha de vencimiento.
        </Text>

        <Text style={styles.label}>
          Fecha de vencimiento
        </Text>

        <TouchableOpacity
          onPress={() =>
            setShowDatePicker(true)
          }
          style={styles.dateInput}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.dateText,
              !dueDate &&
                styles.datePlaceholder,
            ]}
          >
            {dueDate ||
              'Selecciona una fecha'}
          </Text>

          <MaterialCommunityIcons
            name="calendar"
            size={22}
            color="#94A3B8"
          />
        </TouchableOpacity>

        {showDatePicker && (
          <DateTimePicker
            value={
              dueDate
                ? new Date(
                    `${dueDate}T12:00:00`
                  )
                : new Date()
            }
            mode="date"
            display="default"
            onChange={
              handleDateChange
            }
          />
        )}

        <TouchableOpacity
          onPress={saveDebt}
          style={[
            styles.button,
            loading &&
              styles.buttonDisabled,
          ]}
          disabled={loading}
          activeOpacity={0.8}
        >
          <Text style={styles.buttonText}>
            {loading
              ? 'Registrando...'
              : 'Registrar deuda'}
          </Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>
          Mis deudas
        </Text>

        {debts.length === 0 && (
          <View style={styles.empty}>
            <MaterialCommunityIcons
              name="cash-remove"
              size={42}
              color="#94A3B8"
            />

            <Text
              style={styles.emptyTitle}
            >
              No tienes deudas registradas
            </Text>

            <Text
              style={styles.emptyText}
            >
              Registra una deuda para comenzar
              a controlar tus pagos.
            </Text>
          </View>
        )}

        {debts.map((debt) => {
          const initialAmount =
            Number(
              debt.initial_amount || 0
            );

          const currentBalance =
            Number(
              debt.current_balance || 0
            );

          const progress =
            initialAmount > 0
              ? 1 -
                currentBalance /
                  initialAmount
              : 0;

          const safeProgress = Math.min(
            Math.max(progress, 0),
            1
          );

          const totalInstallments =
            Number(
              debt.total_installments || 0
            );

          const paidInstallments =
            Number(
              debt.paid_installments || 0
            );

          const pendingInstallments =
            Number(
              debt.pending_installments || 0
            );

          const overdueInstallments =
            Number(
              debt.overdue_installments || 0
            );

          const isPaid =
            currentBalance <=
            0.000001;

          return (
            <View
              key={debt.id}
              style={styles.debt}
            >
              <View
                style={styles.debtHeader}
              >
                <View
                  style={
                    styles.debtTitleContainer
                  }
                >
                  <Text
                    style={styles.debtName}
                    numberOfLines={2}
                  >
                    {debt.name}
                  </Text>

                  <Text
                    style={styles.creditor}
                  >
                    {debt.creditor}
                  </Text>
                </View>

                <View
                  style={
                    styles.balanceContainer
                  }
                >
                  <Text
                    style={[
                      styles.balance,
                      isPaid &&
                        styles.paidBalance,
                    ]}
                  >
                    {money(currentBalance)}
                  </Text>

                  <Text
                    style={
                      styles.balanceLabel
                    }
                  >
                    {isPaid
                      ? 'Liquidada'
                      : 'Saldo pendiente'}
                  </Text>
                </View>
              </View>

              <View
                style={
                  styles.progressBackground
                }
              >
                <View
                  style={[
                    styles.progress,
                    {
                      width: `${
                        safeProgress *
                        100
                      }%`,
                    },
                  ]}
                />
              </View>

              <View
                style={styles.progressLabels}
              >
                <Text
                  style={styles.progressText}
                >
                  Pagado: {Math.round(
                    safeProgress * 100
                  )}%
                </Text>

                <Text
                  style={styles.progressText}
                >
                  Inicial:{' '}
                  {money(initialAmount)}
                </Text>
              </View>

              <View
                style={styles.debtInfo}
              >
                <View
                  style={
                    styles.infoItem
                  }
                >
                  <Text
                    style={
                      styles.infoLabel
                    }
                  >
                    Cuotas
                  </Text>

                  <Text
                    style={
                      styles.infoValue
                    }
                  >
                    {totalInstallments}
                  </Text>
                </View>

                <View
                  style={
                    styles.infoItem
                  }
                >
                  <Text
                    style={
                      styles.infoLabel
                    }
                  >
                    Pagadas
                  </Text>

                  <Text
                    style={[
                      styles.infoValue,
                      styles.greenText,
                    ]}
                  >
                    {paidInstallments}
                  </Text>
                </View>

                <View
                  style={
                    styles.infoItem
                  }
                >
                  <Text
                    style={
                      styles.infoLabel
                    }
                  >
                    Pendientes
                  </Text>

                  <Text
                    style={
                      styles.infoValue
                    }
                  >
                    {pendingInstallments}
                  </Text>
                </View>

                {overdueInstallments >
                  0 && (
                  <View
                    style={
                      styles.infoItem
                    }
                  >
                    <Text
                      style={
                        styles.infoLabel
                      }
                    >
                      Vencidas
                    </Text>

                    <Text
                      style={[
                        styles.infoValue,
                        styles.redText,
                      ]}
                    >
                      {
                        overdueInstallments
                      }
                    </Text>
                  </View>
                )}
              </View>

              <View
                style={styles.extraInfo}
              >
                <Text
                  style={styles.info}
                >
                  Interés anual:{' '}
                  {Number(
                    debt.interest_rate ||
                      0
                  ).toFixed(2)}
                  %
                </Text>

                {debt.due_date && (
                  <Text
                    style={styles.dueDate}
                  >
                    Primera cuota:{' '}
                    {debt.due_date}
                  </Text>
                )}
              </View>

              {!isPaid && (
                <TouchableOpacity
                  onPress={() =>
                    openPaymentModal(
                      debt
                    )
                  }
                  style={
                    styles.paymentButton
                  }
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="cash-plus"
                    size={20}
                    color="#FFFFFF"
                  />

                  <Text
                    style={
                      styles.paymentText
                    }
                  >
                    Registrar pago
                  </Text>
                </TouchableOpacity>
              )}

              <View
                style={
                  styles.secondaryButtons
                }
              >
                <TouchableOpacity
                  onPress={() =>
                    openInstallments(
                      debt
                    )
                  }
                  style={
                    styles.secondaryButton
                  }
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name="calendar-month"
                    size={18}
                    color="#2563EB"
                  />

                  <Text
                    style={
                      styles.secondaryButtonText
                    }
                  >
                    Ver cuotas
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() =>
                    openPayments(
                      debt
                    )
                  }
                  style={
                    styles.secondaryButton
                  }
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name="history"
                    size={18}
                    color="#2563EB"
                  />

                  <Text
                    style={
                      styles.secondaryButtonText
                    }
                  >
                    Ver pagos
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal
        visible={paymentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={
          closePaymentModal
        }
      >
        <View
          style={styles.modalOverlay}
        >
          <View
            style={styles.paymentModal}
          >
            <View
              style={styles.modalHeader}
            >
              <View>
                <Text
                  style={
                    styles.modalTitle
                  }
                >
                  Registrar pago
                </Text>

                {selectedDebt && (
                  <Text
                    style={
                      styles.modalSubtitle
                    }
                  >
                    {selectedDebt.name}
                  </Text>
                )}
              </View>

              <TouchableOpacity
                onPress={
                  closePaymentModal
                }
                disabled={
                  paymentLoading
                }
                style={
                  styles.closeButton
                }
              >
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            {selectedDebt && (
              <>
                <View
                  style={
                    styles.currentBalanceBox
                  }
                >
                  <Text
                    style={
                      styles.currentBalanceLabel
                    }
                  >
                    Saldo actual
                  </Text>

                  <Text
                    style={
                      styles.currentBalanceAmount
                    }
                  >
                    {money(
                      selectedDebt.current_balance
                    )}
                  </Text>
                </View>

                <Text
                  style={styles.modalLabel}
                >
                  Importe del pago
                </Text>

                <TextInput
                  value={paymentAmount}
                  onChangeText={
                    setPaymentAmount
                  }
                  placeholder="0.00"
                  placeholderTextColor="#94A3B8"
                  keyboardType="decimal-pad"
                  style={
                    styles.modalInput
                  }
                  editable={
                    !paymentLoading
                  }
                  autoFocus
                />

                <Text
                  style={styles.modalLabel}
                >
                  Nota
                </Text>

                <TextInput
                  value={paymentNote}
                  onChangeText={
                    setPaymentNote
                  }
                  placeholder="Ej. Pago mensual"
                  placeholderTextColor="#94A3B8"
                  style={[
                    styles.modalInput,
                    styles.noteInput,
                  ]}
                  multiline
                  editable={
                    !paymentLoading
                  }
                />

                <Text
                  style={
                    styles.paymentInfo
                  }
                >
                  El pago se aplicará
                  automáticamente a las cuotas
                  pendientes, empezando por la
                  más próxima.
                </Text>

                <TouchableOpacity
                  onPress={
                    registerPayment
                  }
                  disabled={
                    paymentLoading
                  }
                  style={[
                    styles.confirmPaymentButton,
                    paymentLoading &&
                      styles.buttonDisabled,
                  ]}
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons
                    name="cash-check"
                    size={21}
                    color="#FFFFFF"
                  />

                  <Text
                    style={
                      styles.confirmPaymentText
                    }
                  >
                    {paymentLoading
                      ? 'Registrando...'
                      : 'Confirmar pago'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={
                    closePaymentModal
                  }
                  disabled={
                    paymentLoading
                  }
                  style={
                    styles.cancelButton
                  }
                >
                  <Text
                    style={
                      styles.cancelButtonText
                    }
                  >
                    Cancelar
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        visible={
          installmentsModalVisible
        }
        transparent
        animationType="slide"
        onRequestClose={
          closeInstallments
        }
      >
        <View
          style={styles.modalOverlay}
        >
          <View
            style={styles.listModal}
          >
            <View
              style={styles.modalHeader}
            >
              <View
                style={
                  styles.modalHeaderText
                }
              >
                <Text
                  style={
                    styles.modalTitle
                  }
                >
                  Cuotas
                </Text>

                {selectedDebtForInstallments && (
                  <Text
                    style={
                      styles.modalSubtitle
                    }
                    numberOfLines={1}
                  >
                    {
                      selectedDebtForInstallments.name
                    }
                  </Text>
                )}
              </View>

              <TouchableOpacity
                onPress={
                  closeInstallments
                }
                style={
                  styles.closeButton
                }
              >
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={
                styles.modalScroll
              }
              contentContainerStyle={
                styles.modalScrollContent
              }
            >
              {selectedInstallments.length ===
                0 && (
                <View
                  style={
                    styles.modalEmpty
                  }
                >
                  <Text
                    style={
                      styles.modalEmptyText
                    }
                  >
                    No hay cuotas
                    registradas.
                  </Text>
                </View>
              )}

              {selectedInstallments.map(
                (installment) => {
                  const remaining =
                    Math.max(
                      Number(
                        installment.amount_due ||
                          0
                      ) -
                        Number(
                          installment.amount_paid ||
                            0
                        ),
                      0
                    );

                  return (
                    <View
                      key={
                        installment.id
                      }
                      style={
                        styles.installmentCard
                      }
                    >
                      <View
                        style={
                          styles.installmentHeader
                        }
                      >
                        <View>
                          <Text
                            style={
                              styles.installmentNumber
                            }
                          >
                            Cuota{' '}
                            {
                              installment.installment_number
                            }
                          </Text>

                          <Text
                            style={
                              styles.installmentDate
                            }
                          >
                            Vence:{' '}
                            {
                              installment.due_date
                            }
                          </Text>
                        </View>

                        <Text
                          style={[
                            styles.statusText,
                            {
                              color:
                                getInstallmentStatusColor(
                                  installment.status
                                ),
                            },
                          ]}
                        >
                          {getInstallmentStatusText(
                            installment.status
                          )}
                        </Text>
                      </View>

                      <View
                        style={
                          styles.installmentAmounts
                        }
                      >
                        <View>
                          <Text
                            style={
                              styles.smallLabel
                            }
                          >
                            Importe
                          </Text>

                          <Text
                            style={
                              styles.installmentAmount
                            }
                          >
                            {money(
                              installment.amount_due
                            )}
                          </Text>
                        </View>

                        <View>
                          <Text
                            style={
                              styles.smallLabel
                            }
                          >
                            Pagado
                          </Text>

                          <Text
                            style={
                              styles.paidAmount
                            }
                          >
                            {money(
                              installment.amount_paid
                            )}
                          </Text>
                        </View>

                        <View>
                          <Text
                            style={
                              styles.smallLabel
                            }
                          >
                            Restante
                          </Text>

                          <Text
                            style={
                              styles.remainingAmount
                            }
                          >
                            {money(
                              remaining
                            )}
                          </Text>
                        </View>
                      </View>

                      <View
                        style={
                          styles.installmentDetails
                        }
                      >
                        <Text
                          style={
                            styles.installmentDetailText
                          }
                        >
                          Capital:{' '}
                          {money(
                            installment.principal_amount
                          )}
                        </Text>

                        <Text
                          style={
                            styles.installmentDetailText
                          }
                        >
                          Interés:{' '}
                          {money(
                            installment.interest_amount
                          )}
                        </Text>
                      </View>
                    </View>
                  );
                }
              )}
            </ScrollView>

            <TouchableOpacity
              onPress={
                closeInstallments
              }
              style={
                styles.modalBottomButton
              }
            >
              <Text
                style={
                  styles.modalBottomButtonText
                }
              >
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={
          paymentsModalVisible
        }
        transparent
        animationType="slide"
        onRequestClose={
          closePayments
        }
      >
        <View
          style={styles.modalOverlay}
        >
          <View
            style={styles.listModal}
          >
            <View
              style={styles.modalHeader}
            >
              <View
                style={
                  styles.modalHeaderText
                }
              >
                <Text
                  style={
                    styles.modalTitle
                  }
                >
                  Historial de pagos
                </Text>

                {selectedDebtForPayments && (
                  <Text
                    style={
                      styles.modalSubtitle
                    }
                    numberOfLines={1}
                  >
                    {
                      selectedDebtForPayments.name
                    }
                  </Text>
                )}
              </View>

              <TouchableOpacity
                onPress={
                  closePayments
                }
                style={
                  styles.closeButton
                }
              >
                <MaterialCommunityIcons
                  name="close"
                  size={24}
                  color="#64748B"
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={
                styles.modalScroll
              }
              contentContainerStyle={
                styles.modalScrollContent
              }
            >
              {selectedPayments.length ===
                0 && (
                <View
                  style={
                    styles.modalEmpty
                  }
                >
                  <MaterialCommunityIcons
                    name="cash-remove"
                    size={40}
                    color="#94A3B8"
                  />

                  <Text
                    style={
                      styles.modalEmptyText
                    }
                  >
                    Todavía no hay pagos
                    registrados.
                  </Text>
                </View>
              )}

              {selectedPayments.map(
                (payment) => (
                  <View
                    key={payment.id}
                    style={
                      styles.paymentHistoryCard
                    }
                  >
                    <View
                      style={
                        styles.paymentHistoryIcon
                      }
                    >
                      <MaterialCommunityIcons
                        name="cash-check"
                        size={22}
                        color="#16A34A"
                      />
                    </View>

                    <View
                      style={
                        styles.paymentHistoryContent
                      }
                    >
                      <Text
                        style={
                          styles.paymentHistoryAmount
                        }
                      >
                        {money(
                          payment.amount
                        )}
                      </Text>

                      <Text
                        style={
                          styles.paymentHistoryDate
                        }
                      >
                        {payment.date}
                      </Text>

                      {!!payment.note && (
                        <Text
                          style={
                            styles.paymentHistoryNote
                          }
                        >
                          {payment.note}
                        </Text>
                      )}
                    </View>
                  </View>
                )
              )}
            </ScrollView>

            <TouchableOpacity
              onPress={
                closePayments
              }
              style={
                styles.modalBottomButton
              }
            >
              <Text
                style={
                  styles.modalBottomButtonText
                }
              >
                Cerrar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 50,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
  },

  subtitle: {
    color: '#64748B',
    marginTop: 5,
    marginBottom: 25,
    lineHeight: 20,
  },

  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginBottom: 15,
    paddingVertical: 6,
    paddingRight: 10,
  },

  backIcon: {
    fontSize: 34,
    lineHeight: 34,
    color: '#2563EB',
    fontWeight: '400',
    marginRight: 5,
  },

  backText: {
    textAlign: 'center',
    color: '#2563EB',
    fontSize: 15,
    fontWeight: '700',
  },

  label: {
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
    marginBottom: 7,
  },

  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 16,
    color: '#0F172A',
  },

  helperText: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 6,
    lineHeight: 17,
  },

  button: {
    backgroundColor: '#2563EB',
    padding: 17,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },

  buttonDisabled: {
    opacity: 0.6,
  },

  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 12,
    color: '#0F172A',
  },

  debt: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  debtHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },

  debtTitleContainer: {
    flex: 1,
  },

  debtName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },

  creditor: {
    color: '#64748B',
    marginTop: 3,
    fontSize: 14,
  },

  balanceContainer: {
    alignItems: 'flex-end',
  },

  balance: {
    fontSize: 18,
    fontWeight: '800',
    color: '#DC2626',
  },

  paidBalance: {
    color: '#16A34A',
  },

  balanceLabel: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },

  progressBackground: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 15,
  },

  progress: {
    height: 8,
    backgroundColor: '#16A34A',
    borderRadius: 4,
  },

  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 7,
  },

  progressText: {
    color: '#64748B',
    fontSize: 11,
  },

  debtInfo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 15,
    gap: 8,
  },

  infoItem: {
    minWidth: '22%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 8,
  },

  infoLabel: {
    color: '#94A3B8',
    fontSize: 10,
    marginBottom: 3,
  },

  infoValue: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '800',
  },

  greenText: {
    color: '#16A34A',
  },

  redText: {
    color: '#DC2626',
  },

  extraInfo: {
    marginTop: 12,
  },

  info: {
    color: '#64748B',
    fontSize: 12,
  },

  dueDate: {
    color: '#F97316',
    fontWeight: '700',
    fontSize: 12,
    marginTop: 5,
  },

  dateInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    paddingHorizontal: 15,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dateText: {
    color: '#0F172A',
    fontSize: 16,
  },

  datePlaceholder: {
    color: '#94A3B8',
  },

  paymentButton: {
    marginTop: 15,
    backgroundColor: '#2563EB',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },

  paymentText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },

  secondaryButtons: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 9,
  },

  secondaryButton: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    paddingVertical: 12,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },

  secondaryButtonText: {
    color: '#2563EB',
    fontWeight: '800',
    fontSize: 12,
  },

  empty: {
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  emptyTitle: {
    color: '#334155',
    fontWeight: '800',
    fontSize: 15,
    marginTop: 10,
  },

  emptyText: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 18,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },

  paymentModal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 20,
    paddingBottom: 30,
    maxHeight: '90%',
  },

  listModal: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 25,
    maxHeight: '90%',
  },

  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },

  modalHeaderText: {
    flex: 1,
  },

  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },

  modalSubtitle: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 3,
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },

  currentBalanceBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 15,
    padding: 16,
    alignItems: 'center',
    marginBottom: 18,
  },

  currentBalanceLabel: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
  },

  currentBalanceAmount: {
    color: '#DC2626',
    fontSize: 26,
    fontWeight: '900',
    marginTop: 4,
  },

  modalLabel: {
    color: '#334155',
    fontWeight: '700',
    marginBottom: 7,
    marginTop: 5,
  },

  modalInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 16,
    color: '#0F172A',
  },

  noteInput: {
    minHeight: 70,
    textAlignVertical: 'top',
  },

  paymentInfo: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 10,
    marginBottom: 15,
  },

  confirmPaymentButton: {
    backgroundColor: '#16A34A',
    padding: 16,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },

  confirmPaymentText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },

  cancelButton: {
    padding: 14,
    alignItems: 'center',
    marginTop: 5,
  },

  cancelButtonText: {
    color: '#64748B',
    fontWeight: '700',
  },

  modalScroll: {
    flexGrow: 0,
  },

  modalScrollContent: {
    paddingBottom: 10,
  },

  installmentCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 15,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  installmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  installmentNumber: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },

  installmentDate: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },

  statusText: {
    fontSize: 12,
    fontWeight: '800',
  },

  installmentAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },

  smallLabel: {
    color: '#94A3B8',
    fontSize: 10,
    marginBottom: 3,
  },

  installmentAmount: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },

  paidAmount: {
    color: '#16A34A',
    fontSize: 14,
    fontWeight: '800',
  },

  remainingAmount: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '800',
  },

  installmentDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },

  installmentDetailText: {
    color: '#64748B',
    fontSize: 11,
  },

  modalBottomButton: {
    backgroundColor: '#EFF6FF',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },

  modalBottomButtonText: {
    color: '#2563EB',
    fontWeight: '800',
  },

  modalEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },

  modalEmptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
  },

  paymentHistoryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 15,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  paymentHistoryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  paymentHistoryContent: {
    flex: 1,
  },

  paymentHistoryAmount: {
    color: '#16A34A',
    fontSize: 17,
    fontWeight: '900',
  },

  paymentHistoryDate: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },

  paymentHistoryNote: {
    color: '#475569',
    fontSize: 12,
    marginTop: 5,
  },
});