import { useFocusEffect, Link } from 'expo-router';
import { useCallback, useState } from 'react';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';
import {
  getDashboardSummary,
  getTransactions,
} from '../db/database';

const money = (value: number) =>
  value.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
  });

export default function Dashboard() {
  const db = useSQLiteContext();

  const [summary, setSummary] = useState({
    income: 0,
    expenses: 0,
    balance: 0,
    debts: 0,
  });

  const [transactions, setTransactions] = useState<any[]>([]);

  const load = useCallback(async () => {
    const data = await getDashboardSummary(db);
    const rows = await getTransactions(db);

    setSummary(data);
    setTransactions(rows.slice(0, 5));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.greeting}>Mis Finanzas</Text>
      <Text style={styles.subtitle}>
        Controla tu dinero desde un solo lugar.
      </Text>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>
          Balance del mes
        </Text>

        <Text style={styles.balance}>
          {money(summary.balance)}
        </Text>

        <View style={styles.balanceRow}>
          <View>
            <Text style={styles.whiteLabel}>
              Ingresos
            </Text>

            <Text style={styles.income}>
              {money(summary.income)}
            </Text>
          </View>

          <View>
            <Text style={styles.whiteLabel}>
              Gastos
            </Text>

            <Text style={styles.expense}>
              {money(summary.expenses)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.cards}>
        <View style={styles.smallCard}>
          <Text style={styles.smallTitle}>
            Deudas
          </Text>

          <Text style={styles.smallValue}>
            {money(summary.debts)}
          </Text>
        </View>

        <View style={styles.smallCard}>
          <Text style={styles.smallTitle}>
            Tasa de ahorro
          </Text>

          <Text style={styles.smallValue}>
            {summary.income > 0
              ? `${Math.round(
                  (summary.balance / summary.income) * 100
                )}%`
              : '0%'}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <Link href="/movements" asChild style={styles.linkButton}>
          <TouchableOpacity style={styles.actionButton}>
            <MaterialCommunityIcons
              name="cash"
              size={22}
              color="#FFFFFF"/>
            <Text style={styles.actionText}>
              Movimiento
            </Text>
          </TouchableOpacity>
        </Link>

        <Link href="/debts" asChild style={styles.linkButton}>
          <TouchableOpacity style={styles.debtButton}>
            <MaterialCommunityIcons
              name="credit-card-outline"
              size={22}
              color="#FFFFFF"/>
            <Text style={styles.debtText}>
              Deuda
            </Text>
          </TouchableOpacity>
        </Link>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          Movimientos recientes
        </Text>

        <Link href="/movements">
          <Text style={styles.link}>
            Ver todos
          </Text>
        </Link>
      </View>

      {transactions.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            Sin movimientos
          </Text>

          <Text style={styles.emptyText}>
            Registra tu primer ingreso o gasto.
          </Text>
        </View>
      ) : (
        transactions.map((transaction) => (
          <View
            key={transaction.id}
            style={styles.transaction}
          >
            <View style={styles.transactionLeft}>
              <View
                style={[
                  styles.icon,
                  transaction.type === 'income'
                    ? styles.incomeIcon
                    : styles.expenseIcon,
                ]}
              >
                <MaterialCommunityIcons
                  name={
                    transaction.type === 'income'
                      ? 'arrow-up-circle'
                      : 'arrow-down-circle'
                  }
                  size={22}
                  color={
                    transaction.type === 'income'
                      ? '#16A34A'
                      : '#DC2626'
                  }
                />
              </View>

              <View>
                <Text style={styles.transactionTitle}>
                  {transaction.category}
                </Text>

                <Text style={styles.transactionDescription}>
                  {transaction.description ||
                    transaction.date}
                </Text>
              </View>
            </View>

            <Text
              style={[
                styles.transactionAmount,
                transaction.type === 'income'
                  ? styles.incomeText
                  : styles.expenseText,
              ]}
            >
              {transaction.type === 'income'
                ? '+'
                : '-'}
              {money(transaction.amount)}
            </Text>
          </View>
        ))
      )}

      <Link href="/reports" asChild>
        <TouchableOpacity style={styles.reportButton}>
          <MaterialCommunityIcons
            name="chart-bar"
            size={22}
            color="#1D4ED8"/>

          <Text style={styles.reportText}>
            Ver reportes
          </Text>
        </TouchableOpacity>
      </Link>

      <Link href="/database" asChild>
        <TouchableOpacity style={styles.databaseButton}>
          <MaterialCommunityIcons
            name="database"
            size={22}
            color="#475569"/>

          <Text style={styles.databaseText}>
            Datos y respaldos
          </Text>
        </TouchableOpacity>
      </Link>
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
    paddingBottom: 40,
  },

  greeting: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
  },

  subtitle: {
    color: '#64748B',
    marginTop: 5,
    marginBottom: 20,
  },

  balanceCard: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 24,
    marginBottom: 15,
  },

  balanceLabel: {
    color: '#CBD5E1',
    fontSize: 14,
  },

  balance: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    marginVertical: 15,
  },

  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  whiteLabel: {
    color: '#94A3B8',
    fontSize: 12,
  },

  income: {
    color: '#4ADE80',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },

  expense: {
    color: '#FB7185',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 4,
  },

  cards: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 15,
  },

  smallCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
  },

  smallTitle: {
    color: '#64748B',
    fontSize: 13,
  },

  smallValue: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
  },

  actions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
  },

  linkButton: {
    flex: 1,
  },

  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  actionButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#2563EB',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  debtButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#505050',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    textAlign: 'center',
  },

  debtText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    textAlign: 'center',
  },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },

  link: {
    color: '#2563EB',
    fontWeight: '700',
  },

  transaction: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  incomeIcon: {
    backgroundColor: '#DCFCE7',
  },

  expenseIcon: {
    backgroundColor: '#FEE2E2',
  },

  iconImage: {
    width: 42,
    height: 42,
    marginRight: 12,
  },

  transactionTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },

  transactionDescription: {
    color: '#94A3B8',
    marginTop: 3,
    maxWidth: 160,
  },

  transactionAmount: {
    fontWeight: '800',
  },

  incomeText: {
    color: '#16A34A',
  },

  expenseText: {
    color: '#DC2626',
  },

  empty: {
    backgroundColor: '#FFFFFF',
    padding: 25,
    borderRadius: 16,
    alignItems: 'center',
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },

  emptyText: {
    color: '#64748B',
    marginTop: 5,
  },

  reportButton: {
    backgroundColor: '#DBEAFE',
    padding: 17,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 20,
  },

  reportText: {
    color: '#1D4ED8',
    fontWeight: '800',
  },

  databaseButton: {
    backgroundColor: '#E2E8F0',
    padding: 17,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 10,
  },

  databaseText: {
    color: '#475569',
    fontWeight: '800',
  },
});