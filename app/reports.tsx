import { useCallback, useState } from 'react';

import { router, useFocusEffect } from 'expo-router';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  Alert,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';

import {
  getCurrentMonthInstallments,
  getDebtsWithSummary,
  getDebtPayments,
} from '../db/database';

import {
  exportExcel,
  exportPdf,
} from '../services/exports';


const money = (value: number) =>
  value.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
  });


type DebtSummary = {
  id: number;
  name: string;
  creditor: string;
  initial_amount: number;
  current_balance: number;
  interest_rate: number;
  due_date: string | null;
  created_at: string;

  total_installments: number | null;
  paid_installments: number | null;
  pending_installments: number | null;
  overdue_installments: number | null;
  total_installments_amount: number | null;
  total_installments_paid: number | null;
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
  debt_name: string;
  creditor: string;
};


type Payment = {
  id: number;
  debt_id: number;
  amount: number;
  date: string;
  note: string;
};


export default function ReportsScreen() {
  const db = useSQLiteContext();

  const today = new Date();

  const [year] = useState(
    today.getFullYear()
  );

  const [month] = useState(
    today.getMonth() + 1
  );

  const monthName = today.toLocaleDateString(
    'es-MX',
    {
      month: 'long',
    }
  );


  const [debts, setDebts] = useState<
    DebtSummary[]
  >([]);

  const [installments, setInstallments] =
    useState<Installment[]>([]);

  const [payments, setPayments] =
    useState<Payment[]>([]);

  const [loading, setLoading] =
    useState(true);


  const loadReportData = useCallback(
    async () => {
      try {
        setLoading(true);

        const debtRows =
          await getDebtsWithSummary(db);

        const installmentRows =
          await getCurrentMonthInstallments(db);

        const debtList =
          debtRows as DebtSummary[];

        const installmentList =
          installmentRows as Installment[];

        setDebts(debtList);
        setInstallments(installmentList);


        const paymentResults: Payment[] = [];

        for (const debt of debtList) {
          const debtPayments =
            await getDebtPayments(
              db,
              debt.id
            );

          paymentResults.push(
            ...(debtPayments as Payment[])
          );
        }

        setPayments(paymentResults);
      } catch (error) {
        console.error(
          'Error cargando reporte:',
          error
        );

        Alert.alert(
          'Error',
          'No se pudo cargar la información del reporte.'
        );
      } finally {
        setLoading(false);
      }
    },
    [db]
  );


  useFocusEffect(
    useCallback(() => {
      loadReportData();
    }, [loadReportData])
  );


  const excel = async () => {
    try {
      await exportExcel(
        db,
        year,
        month
      );
    } catch (error) {
      console.error(error);

      Alert.alert(
        'Error',
        'No se pudo generar el Excel.'
      );
    }
  };


  const pdf = async () => {
    try {
      await exportPdf(
        db,
        year,
        month
      );
    } catch (error) {
      console.error(error);

      Alert.alert(
        'Error',
        'No se pudo generar el PDF.'
      );
    }
  };


  const totalDebt =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.current_balance || 0
        ),
      0
    );


  const totalInitialDebt =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.initial_amount || 0
        ),
      0
    );


  const totalPaidDebt =
    Math.max(
      totalInitialDebt -
        totalDebt,
      0
    );


  const totalInstallments =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.total_installments || 0
        ),
      0
    );


  const paidInstallments =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.paid_installments || 0
        ),
      0
    );


  const pendingInstallments =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.pending_installments || 0
        ),
      0
    );


  const overdueInstallments =
    debts.reduce(
      (total, debt) =>
        total +
        Number(
          debt.overdue_installments || 0
        ),
      0
    );


  const monthInstallmentAmount =
    installments.reduce(
      (total, installment) =>
        total +
        Number(
          installment.amount_due || 0
        ),
      0
    );


  const monthPaidAmount =
    installments.reduce(
      (total, installment) =>
        total +
        Number(
          installment.amount_paid || 0
        ),
      0
    );


  const monthPendingAmount =
    Math.max(
      monthInstallmentAmount -
        monthPaidAmount,
      0
    );


  const overdueThisMonth =
    installments.filter(
      installment =>
        installment.status ===
        'overdue'
    ).length;


  const paidThisMonth =
    installments.filter(
      installment =>
        installment.status ===
        'paid'
    ).length;


  const partialThisMonth =
    installments.filter(
      installment =>
        installment.status ===
        'partial'
    ).length;


  const pendingThisMonth =
    installments.filter(
      installment =>
        installment.status ===
        'pending'
    ).length;


  const sortedPayments =
    [...payments]
      .sort((a, b) => {
        if (a.date === b.date) {
          return b.id - a.id;
        }

        return b.date.localeCompare(
          a.date
        );
      })
      .slice(0, 10);


  const getStatusText = (
    status: string
  ) => {
    switch (status) {
      case 'paid':
        return 'Pagada';

      case 'partial':
        return 'Pago parcial';

      case 'overdue':
        return 'Vencida';

      case 'pending':
      default:
        return 'Pendiente';
    }
  };


  const getStatusColor = (
    status: string
  ) => {
    switch (status) {
      case 'paid':
        return '#16A34A';

      case 'partial':
        return '#F59E0B';

      case 'overdue':
        return '#DC2626';

      case 'pending':
      default:
        return '#2563EB';
    }
  };


  const formatDate = (
    date: string
  ) => {
    if (!date) {
      return '';
    }

    const parts =
      date.split('-');

    if (parts.length !== 3) {
      return date;
    }

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };


  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={
        styles.content
      }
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
        Reportes
      </Text>


      <Text style={styles.subtitle}>
        Reporte de {monthName} {year}
      </Text>


      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View
            style={styles.cardIconContainer}
          >
            <MaterialCommunityIcons
              name="chart-box"
              size={24}
              color="#2563EB"
            />
          </View>

          <View
            style={styles.cardHeaderText}
          >
            <Text
              style={styles.cardTitle}
            >
              Reporte mensual
            </Text>

            <Text
              style={styles.cardText}
            >
              Incluye ingresos, gastos,
              categorías, fechas,
              balance y ahora también
              información de tus deudas.
            </Text>
          </View>
        </View>
      </View>


      <Text style={styles.sectionTitle}>
        Resumen de deudas
      </Text>


      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator
            size="large"
            color="#2563EB"
          />

          <Text
            style={styles.loadingText}
          >
            Cargando información...
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.summaryGrid}>

            <View
              style={[
                styles.summaryCard,
                styles.blueCard,
              ]}
            >
              <MaterialCommunityIcons
                name="credit-card-outline"
                size={25}
                color="#2563EB"
              />

              <Text
                style={styles.summaryLabel}
              >
                Deuda actual
              </Text>

              <Text
                style={[
                  styles.summaryValue,
                  {
                    color: '#DC2626',
                  },
                ]}
              >
                {money(totalDebt)}
              </Text>
            </View>


            <View
              style={[
                styles.summaryCard,
                styles.greenCard,
              ]}
            >
              <MaterialCommunityIcons
                name="cash-check"
                size={25}
                color="#16A34A"
              />

              <Text
                style={styles.summaryLabel}
              >
                Pagado
              </Text>

              <Text
                style={[
                  styles.summaryValue,
                  {
                    color: '#16A34A',
                  },
                ]}
              >
                {money(totalPaidDebt)}
              </Text>
            </View>


            <View
              style={[
                styles.summaryCard,
                styles.orangeCard,
              ]}
            >
              <MaterialCommunityIcons
                name="calendar-clock"
                size={25}
                color="#F97316"
              />

              <Text
                style={styles.summaryLabel}
              >
                Cuotas
              </Text>

              <Text
                style={styles.summaryValue}
              >
                {totalInstallments}
              </Text>

              <Text
                style={styles.smallSummary}
              >
                {paidInstallments} pagadas
              </Text>
            </View>


            <View
              style={[
                styles.summaryCard,
                styles.redCard,
              ]}
            >
              <MaterialCommunityIcons
                name="alert-circle-outline"
                size={25}
                color="#DC2626"
              />

              <Text
                style={styles.summaryLabel}
              >
                Vencidas
              </Text>

              <Text
                style={[
                  styles.summaryValue,
                  {
                    color: '#DC2626',
                  },
                ]}
              >
                {overdueInstallments}
              </Text>

              <Text
                style={styles.smallSummary}
              >
                cuotas
              </Text>
            </View>

          </View>


          <View style={styles.monthCard}>

            <View
              style={styles.monthHeader}
            >
              <View
                style={
                  styles.monthIconContainer
                }
              >
                <MaterialCommunityIcons
                  name="calendar-month"
                  size={25}
                  color="#7C3AED"
                />
              </View>

              <View>
                <Text
                  style={styles.monthTitle}
                >
                  Cuotas de {monthName}
                </Text>

                <Text
                  style={styles.monthSubtitle}
                >
                  Estado de las cuotas del
                  mes actual
                </Text>
              </View>
            </View>


            <View
              style={styles.monthRow}
            >
              <Text
                style={styles.monthLabel}
              >
                Total de cuotas
              </Text>

              <Text
                style={styles.monthValue}
              >
                {money(
                  monthInstallmentAmount
                )}
              </Text>
            </View>


            <View
              style={styles.monthRow}
            >
              <Text
                style={styles.monthLabel}
              >
                Pagado
              </Text>

              <Text
                style={[
                  styles.monthValue,
                  {
                    color: '#16A34A',
                  },
                ]}
              >
                {money(
                  monthPaidAmount
                )}
              </Text>
            </View>


            <View
              style={[
                styles.monthRow,
                {
                  borderBottomWidth: 0,
                },
              ]}
            >
              <Text
                style={styles.monthLabel}
              >
                Pendiente
              </Text>

              <Text
                style={[
                  styles.monthValue,
                  {
                    color: '#DC2626',
                  },
                ]}
              >
                {money(
                  monthPendingAmount
                )}
              </Text>
            </View>


            <View
              style={styles.statusRow}
            >

              <View
                style={styles.statusItem}
              >
                <Text
                  style={[
                    styles.statusNumber,
                    {
                      color: '#16A34A',
                    },
                  ]}
                >
                  {paidThisMonth}
                </Text>

                <Text
                  style={styles.statusLabel}
                >
                  Pagadas
                </Text>
              </View>


              <View
                style={styles.statusItem}
              >
                <Text
                  style={[
                    styles.statusNumber,
                    {
                      color: '#F59E0B',
                    },
                  ]}
                >
                  {partialThisMonth}
                </Text>

                <Text
                  style={styles.statusLabel}
                >
                  Parciales
                </Text>
              </View>


              <View
                style={styles.statusItem}
              >
                <Text
                  style={[
                    styles.statusNumber,
                    {
                      color: '#2563EB',
                    },
                  ]}
                >
                  {pendingThisMonth}
                </Text>

                <Text
                  style={styles.statusLabel}
                >
                  Pendientes
                </Text>
              </View>


              <View
                style={styles.statusItem}
              >
                <Text
                  style={[
                    styles.statusNumber,
                    {
                      color: '#DC2626',
                    },
                  ]}
                >
                  {overdueThisMonth}
                </Text>

                <Text
                  style={styles.statusLabel}
                >
                  Vencidas
                </Text>
              </View>

            </View>

          </View>


          <Text style={styles.sectionTitle}>
            Mis deudas
          </Text>


          {debts.length === 0 ? (
            <View style={styles.empty}>
              <MaterialCommunityIcons
                name="credit-card-off-outline"
                size={38}
                color="#94A3B8"
              />

              <Text
                style={styles.emptyTitle}
              >
                No tienes deudas
              </Text>

              <Text
                style={styles.emptyText}
              >
                Cuando registres una deuda,
                aparecerá aquí su información
                para el reporte.
              </Text>
            </View>
          ) : (
            debts.map((debt) => {

              const initial =
                Number(
                  debt.initial_amount || 0
                );

              const current =
                Number(
                  debt.current_balance || 0
                );

              const paid =
                Math.max(
                  initial - current,
                  0
                );

              const progress =
                initial > 0
                  ? Math.min(
                      Math.max(
                        paid / initial,
                        0
                      ),
                      1
                    )
                  : 0;

              const totalDebtInstallments =
                Number(
                  debt.total_installments ||
                    0
                );

              const paidDebtInstallments =
                Number(
                  debt.paid_installments ||
                    0
                );

              const overdueDebtInstallments =
                Number(
                  debt.overdue_installments ||
                    0
                );

              return (
                <View
                  key={debt.id}
                  style={styles.debtCard}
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
                        style={
                          styles.debtName
                        }
                      >
                        {debt.name}
                      </Text>

                      <Text
                        style={
                          styles.debtCreditor
                        }
                      >
                        {debt.creditor}
                      </Text>
                    </View>

                    <Text
                      style={styles.debtBalance}
                    >
                      {money(current)}
                    </Text>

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
                            progress * 100
                          }%`,
                        },
                      ]}
                    />
                  </View>


                  <View
                    style={
                      styles.debtAmounts
                    }
                  >
                    <Text
                      style={
                        styles.debtAmountText
                      }
                    >
                      Inicial:{' '}
                      {money(initial)}
                    </Text>

                    <Text
                      style={
                        styles.debtAmountText
                      }
                    >
                      Pagado:{' '}
                      {money(paid)}
                    </Text>
                  </View>


                  <View
                    style={styles.debtStats}
                  >

                    <View
                      style={
                        styles.debtStat
                      }
                    >
                      <Text
                        style={
                          styles.debtStatNumber
                        }
                      >
                        {
                          totalDebtInstallments
                        }
                      </Text>

                      <Text
                        style={
                          styles.debtStatLabel
                        }
                      >
                        Cuotas
                      </Text>
                    </View>


                    <View
                      style={
                        styles.debtStat
                      }
                    >
                      <Text
                        style={[
                          styles.debtStatNumber,
                          {
                            color:
                              '#16A34A',
                          },
                        ]}
                      >
                        {
                          paidDebtInstallments
                        }
                      </Text>

                      <Text
                        style={
                          styles.debtStatLabel
                        }
                      >
                        Pagadas
                      </Text>
                    </View>


                    <View
                      style={
                        styles.debtStat
                      }
                    >
                      <Text
                        style={[
                          styles.debtStatNumber,
                          {
                            color:
                              overdueDebtInstallments >
                              0
                                ? '#DC2626'
                                : '#64748B',
                          },
                        ]}
                      >
                        {
                          overdueDebtInstallments
                        }
                      </Text>

                      <Text
                        style={
                          styles.debtStatLabel
                        }
                      >
                        Vencidas
                      </Text>
                    </View>

                  </View>


                  <View
                    style={styles.debtFooter}
                  >

                    <Text
                      style={
                        styles.interestText
                      }
                    >
                      Interés:{' '}
                      {
                        debt.interest_rate
                      }%
                    </Text>


                    {debt.due_date && (
                      <Text
                        style={
                          styles.dueDate
                        }
                      >
                        Vence:{' '}
                        {formatDate(
                          debt.due_date
                        )}
                      </Text>
                    )}

                  </View>

                </View>
              );
            })
          )}


          <Text style={styles.sectionTitle}>
            Cuotas del mes
          </Text>


          {installments.length === 0 ? (
            <View style={styles.empty}>
              <MaterialCommunityIcons
                name="calendar-remove"
                size={38}
                color="#94A3B8"
              />

              <Text
                style={styles.emptyTitle}
              >
                No hay cuotas este mes
              </Text>

              <Text
                style={styles.emptyText}
              >
                No existen cuotas registradas
                para este mes.
              </Text>
            </View>
          ) : (
            installments.map(
              (installment) => (
                <View
                  key={installment.id}
                  style={styles.installmentCard}
                >

                  <View
                    style={
                      styles.installmentHeader
                    }
                  >

                    <View
                      style={
                        styles.installmentTitle
                      }
                    >
                      <Text
                        style={
                          styles.installmentDebtName
                        }
                      >
                        {installment.debt_name}
                      </Text>

                      <Text
                        style={
                          styles.installmentNumber
                        }
                      >
                        Cuota #
                        {
                          installment.installment_number
                        }
                      </Text>
                    </View>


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


                  <View
                    style={
                      styles.installmentInfo
                    }
                  >

                    <Text
                      style={
                        styles.installmentDate
                      }
                    >
                      Vence:{' '}
                      {formatDate(
                        installment.due_date
                      )}
                    </Text>


                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            `${getStatusColor(
                              installment.status
                            )}18`,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          {
                            color:
                              getStatusColor(
                                installment.status
                              ),
                          },
                        ]}
                      >
                        {
                          getStatusText(
                            installment.status
                          )
                        }
                      </Text>
                    </View>

                  </View>


                  {installment.amount_paid >
                    0 && (
                    <Text
                      style={
                        styles.installmentPaid
                      }
                    >
                      Pagado:{' '}
                      {money(
                        installment.amount_paid
                      )}
                    </Text>
                  )}

                </View>
              )
            )
          )}


          <Text style={styles.sectionTitle}>
            Últimos pagos de deudas
          </Text>


          {sortedPayments.length === 0 ? (
            <View style={styles.empty}>
              <MaterialCommunityIcons
                name="cash-remove"
                size={38}
                color="#94A3B8"
              />

              <Text
                style={styles.emptyTitle}
              >
                No hay pagos registrados
              </Text>

              <Text
                style={styles.emptyText}
              >
                Cuando registres pagos de tus
                deudas, aparecerán aquí.
              </Text>
            </View>
          ) : (
            <View
              style={styles.paymentsCard}
            >
              {sortedPayments.map(
                (payment, index) => {

                  const debt =
                    debts.find(
                      item =>
                        item.id ===
                        payment.debt_id
                    );

                  return (
                    <View
                      key={payment.id}
                      style={[
                        styles.paymentRow,
                        index ===
                          sortedPayments.length -
                            1 &&
                          styles.lastPaymentRow,
                      ]}
                    >

                      <View
                        style={
                          styles.paymentIcon
                        }
                      >
                        <MaterialCommunityIcons
                          name="cash-check"
                          size={20}
                          color="#16A34A"
                        />
                      </View>


                      <View
                        style={
                          styles.paymentDetails
                        }
                      >
                        <Text
                          style={
                            styles.paymentDebtName
                          }
                        >
                          {debt?.name ||
                            'Deuda'}
                        </Text>

                        <Text
                          style={
                            styles.paymentDate
                          }
                        >
                          {formatDate(
                            payment.date
                          )}
                        </Text>

                        {payment.note ? (
                          <Text
                            style={
                              styles.paymentNote
                            }
                            numberOfLines={1}
                          >
                            {payment.note}
                          </Text>
                        ) : null}
                      </View>


                      <Text
                        style={
                          styles.paymentAmount
                        }
                      >
                        {money(
                          payment.amount
                        )}
                      </Text>

                    </View>
                  );
                }
              )}
            </View>
          )}
        </>
      )}


      <Text style={styles.sectionTitle}>
        Exportar reporte
      </Text>


      <View style={styles.exportCard}>
        <Text
          style={styles.exportTitle}
        >
          Reporte de {monthName}
        </Text>

        <Text
          style={styles.exportText}
        >
          Puedes generar el reporte mensual
          en Excel o PDF.
        </Text>


        <TouchableOpacity
          style={styles.excel}
          onPress={excel}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="file-excel"
            size={22}
            color="#FFFFFF"
          />

          <Text
            style={styles.excelText}
          >
            Exportar Excel
          </Text>
        </TouchableOpacity>


        <TouchableOpacity
          style={styles.pdf}
          onPress={pdf}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name="file-pdf-box"
            size={22}
            color="#FFFFFF"
          />

          <Text
            style={styles.pdfText}
          >
            Exportar PDF
          </Text>
        </TouchableOpacity>
      </View>


      <Text style={styles.note}>
        La información se obtiene directamente
        de tu base de datos local. Los datos
        incluyen deudas, cuotas y pagos
        registrados en la aplicación.
      </Text>

    </ScrollView>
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


  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
  },


  subtitle: {
    color: '#64748B',
    marginTop: 5,
    marginBottom: 25,
    textTransform: 'capitalize',
  },


  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    marginBottom: 25,
  },


  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },


  cardIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },


  cardHeaderText: {
    flex: 1,
  },


  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },


  cardText: {
    color: '#64748B',
    lineHeight: 21,
    marginTop: 6,
  },


  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
    marginTop: 5,
  },


  loading: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 30,
    alignItems: 'center',
    marginBottom: 20,
  },


  loadingText: {
    color: '#64748B',
    marginTop: 10,
  },


  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 15,
  },


  summaryCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },


  blueCard: {
    borderColor: '#DBEAFE',
  },


  greenCard: {
    borderColor: '#DCFCE7',
  },


  orangeCard: {
    borderColor: '#FFEDD5',
  },


  redCard: {
    borderColor: '#FEE2E2',
  },


  summaryLabel: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 8,
  },


  summaryValue: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
  },


  smallSummary: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },


  monthCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 25,
  },


  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },


  monthIconContainer: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },


  monthTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },


  monthSubtitle: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },


  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },


  monthLabel: {
    color: '#64748B',
    fontSize: 14,
  },


  monthValue: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },


  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },


  statusItem: {
    alignItems: 'center',
    flex: 1,
  },


  statusNumber: {
    fontSize: 19,
    fontWeight: '800',
  },


  statusLabel: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 3,
  },


  empty: {
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 17,
    alignItems: 'center',
    marginBottom: 20,
  },


  emptyTitle: {
    color: '#334155',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },


  emptyText: {
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 5,
  },


  debtCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 18,
    marginBottom: 12,
  },


  debtHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },


  debtTitleContainer: {
    flex: 1,
    paddingRight: 10,
  },


  debtName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },


  debtCreditor: {
    color: '#64748B',
    marginTop: 3,
  },


  debtBalance: {
    fontSize: 17,
    fontWeight: '800',
    color: '#DC2626',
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


  debtAmounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 9,
  },


  debtAmountText: {
    color: '#64748B',
    fontSize: 11,
  },


  debtStats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },


  debtStat: {
    flex: 1,
    alignItems: 'center',
  },


  debtStatNumber: {
    color: '#2563EB',
    fontSize: 17,
    fontWeight: '800',
  },


  debtStatLabel: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },


  debtFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 13,
  },


  interestText: {
    color: '#64748B',
    fontSize: 12,
  },


  dueDate: {
    color: '#F97316',
    fontSize: 12,
    fontWeight: '700',
  },


  installmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 16,
    marginBottom: 10,
  },


  installmentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },


  installmentTitle: {
    flex: 1,
    paddingRight: 10,
  },


  installmentDebtName: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '800',
  },


  installmentNumber: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 3,
  },


  installmentAmount: {
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '800',
  },


  installmentInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },


  installmentDate: {
    color: '#64748B',
    fontSize: 12,
  },


  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },


  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },


  installmentPaid: {
    color: '#16A34A',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 8,
  },


  paymentsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 15,
    marginBottom: 20,
  },


  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },


  lastPaymentRow: {
    borderBottomWidth: 0,
  },


  paymentIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },


  paymentDetails: {
    flex: 1,
  },


  paymentDebtName: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
  },


  paymentDate: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },


  paymentNote: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 2,
  },


  paymentAmount: {
    color: '#16A34A',
    fontSize: 15,
    fontWeight: '800',
    marginLeft: 8,
  },


  exportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    marginBottom: 15,
  },


  exportTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
  },


  exportText: {
    color: '#64748B',
    lineHeight: 20,
    marginTop: 5,
    marginBottom: 16,
  },


  excel: {
    backgroundColor: '#16A34A',
    padding: 17,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginBottom: 12,
  },


  excelText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
    marginLeft: 9,
  },


  pdf: {
    backgroundColor: '#DC2626',
    padding: 17,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },


  pdfText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
    marginLeft: 9,
  },


  note: {
    textAlign: 'center',
    color: '#94A3B8',
    marginTop: 10,
    marginBottom: 20,
    lineHeight: 20,
    paddingHorizontal: 10,
  },

});