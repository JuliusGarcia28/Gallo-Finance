import {
  router,
  useFocusEffect,
} from 'expo-router';

import {
  useCallback,
  useState,
} from 'react';

import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';

import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { useSQLiteContext } from 'expo-sqlite';

import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getTransactions,
} from '../db/database';

import {
  useAppAlert,
} from '../components/AlertProvider';

const money = (value: number) =>
  value.toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
  });

export default function MovementsScreen() {
  const db = useSQLiteContext();

  const {
    success,
    warning,
    error,
    confirm,
  } = useAppAlert();

  const [type, setType] =
    useState<'income' | 'expense'>(
      'expense'
    );

  const [amount, setAmount] =
    useState('');

  const [category, setCategory] =
    useState('Otros gastos');

  const [description, setDescription] =
    useState('');

  const [categories, setCategories] =
    useState<any[]>([]);

  const [transactions, setTransactions] =
    useState<any[]>([]);

  const [saving, setSaving] =
    useState(false);

  const load = useCallback(
    async () => {
      try {
        const cats =
          await getCategories(
            db,
            type
          );

        const rows =
          await getTransactions(db);

        setCategories(cats);

        setTransactions(
          rows as any[]
        );

        if (cats.length > 0) {
          const categoryExists =
            cats.some(
              (item) =>
                item.name === category
            );

          if (!categoryExists) {
            setCategory(
              cats[0].name
            );
          }
        } else {
          setCategory('');
        }
      } catch (err) {
        console.error(
          'Error cargando movimientos:',
          err
        );

        error(
          'No se pudieron cargar los movimientos',
          'Ocurrió un problema al consultar la base de datos.'
        );
      }
    },
    [
      db,
      type,
      category,
      error,
    ]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const save = async () => {
    const normalizedAmount =
      amount
        .trim()
        .replace(',', '.');

    const numericAmount =
      Number(normalizedAmount);

    if (
      !Number.isFinite(
        numericAmount
      ) ||
      numericAmount <= 0
    ) {
      warning(
        'Cantidad inválida',
        'Introduce una cantidad mayor a $0.00.'
      );

      return;
    }

    if (!category) {
      warning(
        'Categoría requerida',
        'Selecciona una categoría para continuar.'
      );

      return;
    }

    if (saving) {
      return;
    }

    try {
      setSaving(true);

      await createTransaction(
        db,
        {
          type,
          amount: numericAmount,
          category,
          description:
            description.trim(),

          date: new Date()
            .toISOString()
            .slice(0, 10),
        }
      );

      setAmount('');
      setDescription('');

      await load();

      success(
        'Movimiento guardado',
        'El movimiento fue registrado correctamente.'
      );
    } catch (err) {
      console.error(
        'Error guardando movimiento:',
        err
      );

      error(
        'No se pudo guardar',
        'Ocurrió un error al registrar el movimiento. Inténtalo nuevamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (
    id: number
  ) => {
    const confirmed =
      await confirm({
        type: 'warning',

        title:
          '¿Eliminar movimiento?',

        message:
          'Esta acción eliminará el movimiento permanentemente y no se puede deshacer.',

        confirmText:
          'Eliminar',

        cancelText:
          'Cancelar',
      });

    if (!confirmed) {
      return;
    }

    try {
      await deleteTransaction(
        db,
        id
      );

      await load();

      success(
        'Movimiento eliminado',
        'El movimiento fue eliminado correctamente.'
      );
    } catch (err) {
      console.error(
        'Error eliminando movimiento:',
        err
      );

      error(
        'No se pudo eliminar',
        'Ocurrió un error al eliminar el movimiento.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={
        Platform.OS === 'ios'
          ? 'padding'
          : undefined
      }
    >
      <ScrollView
        contentContainerStyle={
          styles.content
        }
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() =>
            router.back()
          }
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text
            style={styles.backIcon}
          >
            ‹
          </Text>

          <Text
            style={styles.backText}
          >
            Volver
          </Text>
        </TouchableOpacity>

        <Text style={styles.title}>
          Movimientos
        </Text>

        <Text style={styles.subtitle}>
          Registra tus ingresos y gastos.
        </Text>

        <View
          style={styles.typeContainer}
        >
          <TouchableOpacity
            onPress={() =>
              setType('expense')
            }
            style={[
              styles.typeButton,
              type === 'expense' &&
                styles.activeExpense,
            ]}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="cash-minus"
              size={22}
              color={
                type === 'expense'
                  ? '#FFFFFF'
                  : '#475569'
              }
            />

            <Text
              style={[
                styles.typeText,
                type === 'expense' &&
                  styles.activeTypeText,
              ]}
            >
              Gasto
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() =>
              setType('income')
            }
            style={[
              styles.typeButton,
              type === 'income' &&
                styles.activeIncome,
            ]}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="cash-plus"
              size={22}
              color={
                type === 'income'
                  ? '#FFFFFF'
                  : '#475569'
              }
            />

            <Text
              style={[
                styles.typeText,
                type === 'income' &&
                  styles.activeTypeText,
              ]}
            >
              Ingreso
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>
          Cantidad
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
          Categoría
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={
            false
          }
          style={styles.categories}
          contentContainerStyle={
            styles.categoriesContent
          }
        >
          {categories.map(
            (item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() =>
                  setCategory(
                    item.name
                  )
                }
                style={[
                  styles.category,
                  category ===
                    item.name &&
                    styles.selectedCategory,
                ]}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryText,
                    category ===
                      item.name &&
                      styles.selectedCategoryText,
                  ]}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            )
          )}
        </ScrollView>

        <Text style={styles.label}>
          Descripción
        </Text>

        <TextInput
          value={description}
          onChangeText={
            setDescription
          }
          placeholder="Ej. Supermercado"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          returnKeyType="done"
        />

        <TouchableOpacity
          onPress={save}
          style={[
            styles.saveButton,
            saving &&
              styles.saveButtonDisabled,
          ]}
          activeOpacity={0.8}
          disabled={saving}
        >
          <MaterialCommunityIcons
            name={
              saving
                ? 'loading'
                : 'content-save'
            }
            size={21}
            color="#FFFFFF"
          />

          <Text
            style={styles.saveText}
          >
            {saving
              ? 'Guardando...'
              : 'Guardar movimiento'}
          </Text>
        </TouchableOpacity>

        <Text
          style={styles.sectionTitle}
        >
          Historial
        </Text>

        {transactions.length ===
        0 ? (
          <View
            style={styles.empty}
          >
            <MaterialCommunityIcons
              name="cash-remove"
              size={40}
              color="#94A3B8"
            />

            <Text
              style={
                styles.emptyTitle
              }
            >
              Sin movimientos
            </Text>

            <Text
              style={
                styles.emptyText
              }
            >
              Registra tu primer
              ingreso o gasto.
            </Text>
          </View>
        ) : (
          transactions.map(
            (item) => (
              <TouchableOpacity
                key={item.id}
                onLongPress={() =>
                  remove(item.id)
                }
                delayLongPress={500}
                style={
                  styles.transaction
                }
                activeOpacity={0.8}
              >
                <View
                  style={
                    styles.transactionLeft
                  }
                >
                  <View
                    style={[
                      styles.transactionIcon,
                      item.type ===
                        'income'
                        ? styles.incomeIcon
                        : styles.expenseIcon,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={
                        item.type ===
                        'income'
                          ? 'arrow-up'
                          : 'arrow-down'
                      }
                      size={20}
                      color={
                        item.type ===
                        'income'
                          ? '#16A34A'
                          : '#DC2626'
                      }
                    />
                  </View>

                  <View
                    style={
                      styles.transactionInfo
                    }
                  >
                    <Text
                      style={
                        styles.transactionTitle
                      }
                    >
                      {item.category}
                    </Text>

                    <Text
                      style={
                        styles.transactionDescription
                      }
                      numberOfLines={1}
                    >
                      {item.description ||
                        'Sin descripción'}{' '}
                      · {item.date}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.amount,
                    item.type ===
                      'income'
                      ? styles.income
                      : styles.expense,
                  ]}
                >
                  {item.type ===
                  'income'
                    ? '+'
                    : '-'}
                  {money(item.amount)}
                </Text>
              </TouchableOpacity>
            )
          )
        )}

        <Text style={styles.help}>
          Mantén presionado un movimiento
          para eliminarlo.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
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

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
  },

  subtitle: {
    color: '#64748B',
    marginBottom: 25,
    marginTop: 5,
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

  typeContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },

  typeButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    padding: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },

  activeExpense: {
    backgroundColor: '#EF4444',
  },

  activeIncome: {
    backgroundColor: '#16A34A',
  },

  typeText: {
    fontWeight: '700',
    color: '#475569',
  },

  activeTypeText: {
    color: '#FFFFFF',
  },

  label: {
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 10,
  },

  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    padding: 15,
    fontSize: 16,
    color: '#0F172A',
  },

  categories: {
    marginVertical: 5,
  },

  categoriesContent: {
    paddingVertical: 2,
  },

  category: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  selectedCategory: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },

  categoryText: {
    color: '#475569',
    fontWeight: '600',
  },

  selectedCategoryText: {
    color: '#FFFFFF',
  },

  saveButton: {
    backgroundColor: '#2563EB',
    minHeight: 54,
    paddingHorizontal: 17,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 20,
    marginBottom: 30,
  },

  saveButtonDisabled: {
    backgroundColor: '#93C5FD',
  },

  saveText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },

  empty: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 25,
    alignItems: 'center',
  },

  emptyTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 10,
  },

  emptyText: {
    color: '#64748B',
    marginTop: 5,
    textAlign: 'center',
  },

  transaction: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 15,
    marginBottom: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  transactionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },

  transactionIcon: {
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

  transactionInfo: {
    flex: 1,
    minWidth: 0,
  },

  transactionTitle: {
    fontWeight: '700',
    color: '#0F172A',
  },

  transactionDescription: {
    color: '#94A3B8',
    marginTop: 4,
    maxWidth: 210,
  },

  amount: {
    fontWeight: '800',
    marginLeft: 10,
  },

  income: {
    color: '#16A34A',
  },

  expense: {
    color: '#DC2626',
  },

  help: {
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 15,
  },
});