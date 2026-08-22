import {
  useFocusEffect,
  router,
} from 'expo-router';

import {
  useCallback,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  MaterialCommunityIcons,
} from '@expo/vector-icons';

import {
  useSQLiteContext,
} from 'expo-sqlite';

import {
  exportDatabase,
  importDatabase,
  getDatabaseInfo,
} from '../services/databaseBackup';

type AlertType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info';

type CustomAlertState = {
  visible: boolean;
  title: string;
  message: string;
  type: AlertType;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
};

export default function DatabaseScreen() {
  const db =
    useSQLiteContext();

  const [
    loading,
    setLoading,
  ] = useState(false);

  const [
    info,
    setInfo,
  ] = useState({
    categories: 0,
    transactions: 0,
    debts: 0,
    debtPayments: 0,
    installments: 0,
  });

  const [
    alert,
    setAlert,
  ] = useState<CustomAlertState>({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showAlert =
    useCallback(
      ({
        title,
        message,
        type = 'info',
        confirmText = 'Aceptar',
        cancelText,
        onConfirm,
        onCancel,
      }: {
        title: string;
        message: string;
        type?: AlertType;
        confirmText?: string;
        cancelText?: string;
        onConfirm?: () => void;
        onCancel?: () => void;
      }) => {
        setAlert({
          visible: true,
          title,
          message,
          type,
          confirmText,
          cancelText,
          onConfirm,
          onCancel,
        });
      },
      []
    );

  const closeAlert =
    useCallback(() => {
      setAlert(
        current => ({
          ...current,
          visible: false,
        })
      );
    }, []);

  const handleAlertConfirm =
    useCallback(() => {
      const callback =
        alert.onConfirm;

      setAlert(
        current => ({
          ...current,
          visible: false,
        })
      );

      if (callback) {
        setTimeout(
          () => {
            callback();
          },
          150
        );
      }
    }, [alert.onConfirm]);

  const handleAlertCancel =
    useCallback(() => {
      const callback =
        alert.onCancel;

      setAlert(
        current => ({
          ...current,
          visible: false,
        })
      );

      if (callback) {
        setTimeout(
          () => {
            callback();
          },
          150
        );
      }
    }, [alert.onCancel]);

  const loadInfo =
    useCallback(
      async () => {
        try {
          const data =
            await getDatabaseInfo(
              db
            );

          setInfo(data);
        } catch (error) {
          console.error(
            error
          );
        }
      },
      [db]
    );

  useFocusEffect(
    useCallback(() => {
      loadInfo();
    }, [loadInfo])
  );

  const handleExport =
    async () => {
      try {
        setLoading(true);

        await exportDatabase(
          db
        );

        showAlert({
          title: 'Respaldo creado',
          message:
            'La base de datos completa se ha preparado para guardarla o compartirla.',
          type: 'success',
          confirmText: 'Aceptar',
        });
      } catch (error) {
        console.error(
          error
        );

        showAlert({
          title: 'Error',
          message:
            error instanceof Error
              ? error.message
              : 'No se pudo crear el respaldo.',
          type: 'error',
          confirmText: 'Aceptar',
        });
      } finally {
        setLoading(false);
      }
    };

  const handleImport =
    () => {
      showAlert({
        title: 'Importar base de datos',
        message:
          'ATENCIÓN: esta acción reemplazará todos los datos actuales de Gallo Finance por los datos del archivo seleccionado.\n\nSe recomienda crear primero un respaldo de la base de datos actual.',
        type: 'warning',
        confirmText: 'Continuar',
        cancelText: 'Cancelar',
        onConfirm:
          async () => {
            try {
              setLoading(
                true
              );

              const result =
                await importDatabase(
                  db
                );

              if (
                result.canceled
              ) {
                return;
              }

              await loadInfo();

              showAlert({
                title:
                  'Importación completada',
                message:
                  `La base de datos fue reemplazada correctamente.\n\nCategorías: ${result.categories}\nMovimientos: ${result.transactions}\nDeudas: ${result.debts}\nPagos de deudas: ${result.debtPayments}\nCuotas: ${result.debtInstallments}`,
                type: 'success',
                confirmText: 'Aceptar',
              });
            } catch (error) {
              console.error(
                error
              );

              showAlert({
                title:
                  'No se pudo importar',
                message:
                  error instanceof Error
                    ? error.message
                    : 'El archivo no pudo ser importado.',
                type: 'error',
                confirmText: 'Aceptar',
              });
            } finally {
              setLoading(
                false
              );
            }
          },
      });
    };

  const getAlertIcon =
    () => {
      if (
        alert.type ===
        'success'
      ) {
        return 'check-circle';
      }

      if (
        alert.type ===
        'error'
      ) {
        return 'alert-circle';
      }

      if (
        alert.type ===
        'warning'
      ) {
        return 'alert';
      }

      return 'information';
    };

  const getAlertColor =
    () => {
      if (
        alert.type ===
        'success'
      ) {
        return '#16A34A';
      }

      if (
        alert.type ===
        'error'
      ) {
        return '#DC2626';
      }

      if (
        alert.type ===
        'warning'
      ) {
        return '#D97706';
      }

      return '#2563EB';
    };

  const getAlertBackground =
    () => {
      if (
        alert.type ===
        'success'
      ) {
        return '#DCFCE7';
      }

      if (
        alert.type ===
        'error'
      ) {
        return '#FEE2E2';
      }

      if (
        alert.type ===
        'warning'
      ) {
        return '#FEF3C7';
      }

      return '#DBEAFE';
    };

  return (
    <View
      style={
        styles.container
      }
    >
      <TouchableOpacity
        onPress={() =>
          router.back()
        }
        style={
          styles.backButton
        }
        activeOpacity={0.7}
      >
        <Text
          style={
            styles.backIcon
          }
        >
          ‹
        </Text>

        <Text
          style={
            styles.backText
          }
        >
          Volver
        </Text>
      </TouchableOpacity>

      <Text
        style={
          styles.title
        }
      >
        Datos y respaldo
      </Text>

      <Text
        style={
          styles.subtitle
        }
      >
        Administra la copia completa de tus datos.
      </Text>

      <View
        style={
          styles.infoCard
        }
      >
        <View
          style={
            styles.infoHeader
          }
        >
          <View
            style={
              styles.infoIcon
            }
          >
            <MaterialCommunityIcons
              name="database"
              size={25}
              color="#2563EB"
            />
          </View>

          <View
            style={
              styles.infoHeaderText
            }
          >
            <Text
              style={
                styles.infoTitle
              }
            >
              Base de datos actual
            </Text>

            <Text
              style={
                styles.infoSubtitle
              }
            >
              finanzas.db
            </Text>
          </View>
        </View>

        <View
          style={
            styles.stats
          }
        >
          <View
            style={
              styles.stat
            }
          >
            <Text
              style={
                styles.statValue
              }
            >
              {info.transactions}
            </Text>

            <Text
              style={
                styles.statLabel
              }
            >
              Movimientos
            </Text>
          </View>

          <View
            style={
              styles.stat
            }
          >
            <Text
              style={
                styles.statValue
              }
            >
              {info.debts}
            </Text>

            <Text
              style={
                styles.statLabel
              }
            >
              Deudas
            </Text>
          </View>

          <View
            style={
              styles.stat
            }
          >
            <Text
              style={
                styles.statValue
              }
            >
              {info.debtPayments}
            </Text>

            <Text
              style={
                styles.statLabel
              }
            >
              Pagos
            </Text>
          </View>

          <View
            style={
              styles.stat
            }
          >
            <Text
              style={
                styles.statValue
              }
            >
              {info.installments}
            </Text>

            <Text
              style={
                styles.statLabel
              }
            >
              Cuotas
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={
          styles.exportButton
        }
        onPress={
          handleExport
        }
        disabled={loading}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons
          name="database-export"
          size={25}
          color="#FFFFFF"
        />

        <View
          style={
            styles.buttonContent
          }
        >
          <Text
            style={
              styles.exportTitle
            }
          >
            Exportar base de datos
          </Text>

          <Text
            style={
              styles.exportSubtitle
            }
          >
            Crear un respaldo completo .db
          </Text>
        </View>

        <MaterialCommunityIcons
          name="chevron-right"
          size={25}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      <TouchableOpacity
        style={
          styles.importButton
        }
        onPress={
          handleImport
        }
        disabled={loading}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons
          name="database-import"
          size={25}
          color="#FFFFFF"
        />

        <View
          style={
            styles.buttonContent
          }
        >
          <Text
            style={
              styles.importTitle
            }
          >
            Importar base de datos
          </Text>

          <Text
            style={
              styles.importSubtitle
            }
          >
            Restaurar un respaldo .db
          </Text>
        </View>

        <MaterialCommunityIcons
          name="chevron-right"
          size={25}
          color="#FFFFFF"
        />
      </TouchableOpacity>

      <View
        style={
          styles.warning
        }
      >
        <MaterialCommunityIcons
          name="shield-check"
          size={23}
          color="#2563EB"
        />

        <Text
          style={
            styles.warningText
          }
        >
          El respaldo contiene todos tus movimientos,
          deudas, pagos, cuotas y categorías. Guarda
          el archivo en un lugar seguro.
        </Text>
      </View>

      {loading && (
        <View
          style={
            styles.loadingOverlay
          }
        >
          <View
            style={
              styles.loadingBox
            }
          >
            <ActivityIndicator
              size="large"
              color="#2563EB"
            />

            <Text
              style={
                styles.loadingText
              }
            >
              Procesando datos...
            </Text>
          </View>
        </View>
      )}

      <Modal
        visible={
          alert.visible
        }
        transparent
        animationType="fade"
        onRequestClose={
          closeAlert
        }
      >
        <View
          style={
            styles.alertOverlay
          }
        >
          <View
            style={
              styles.alertBox
            }
          >
            <View
              style={[
                styles.alertIcon,
                {
                  backgroundColor:
                    getAlertBackground(),
                },
              ]}
            >
              <MaterialCommunityIcons
                name={
                  getAlertIcon()
                }
                size={30}
                color={
                  getAlertColor()
                }
              />
            </View>

            <Text
              style={
                styles.alertTitle
              }
            >
              {alert.title}
            </Text>

            <Text
              style={
                styles.alertMessage
              }
            >
              {alert.message}
            </Text>

            <View
              style={
                styles.alertButtons
              }
            >
              {alert.cancelText && (
                <TouchableOpacity
                  style={
                    styles.alertCancelButton
                  }
                  onPress={
                    handleAlertCancel
                  }
                  activeOpacity={0.8}
                >
                  <Text
                    style={
                      styles.alertCancelText
                    }
                  >
                    {
                      alert.cancelText
                    }
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.alertConfirmButton,
                  {
                    backgroundColor:
                      getAlertColor(),
                    flex:
                      alert.cancelText
                        ? 1
                        : undefined,
                  },
                ]}
                onPress={
                  handleAlertConfirm
                }
                activeOpacity={0.8}
              >
                <Text
                  style={
                    styles.alertConfirmText
                  }
                >
                  {
                    alert.confirmText ||
                    'Aceptar'
                  }
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor:
        '#F8FAFC',
      padding: 20,
      paddingTop: 60,
    },

    backButton: {
      flexDirection:
        'row',
      alignItems:
        'center',
      justifyContent:
        'center',
      alignSelf:
        'flex-start',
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
      textAlign:
        'center',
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
      lineHeight: 21,
    },

    infoCard: {
      backgroundColor:
        '#FFFFFF',
      borderRadius: 20,
      padding: 20,
      marginBottom: 18,
    },

    infoHeader: {
      flexDirection:
        'row',
      alignItems:
        'center',
    },

    infoIcon: {
      width: 50,
      height: 50,
      borderRadius: 15,
      backgroundColor:
        '#DBEAFE',
      alignItems:
        'center',
      justifyContent:
        'center',
      marginRight: 13,
    },

    infoHeaderText: {
      flex: 1,
    },

    infoTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: '#0F172A',
    },

    infoSubtitle: {
      color: '#64748B',
      marginTop: 3,
      fontSize: 13,
    },

    stats: {
      flexDirection:
        'row',
      justifyContent:
        'space-between',
      marginTop: 22,
      paddingTop: 18,
      borderTopWidth: 1,
      borderTopColor:
        '#E2E8F0',
    },

    stat: {
      alignItems:
        'center',
      flex: 1,
    },

    statValue: {
      fontSize: 20,
      fontWeight: '800',
      color: '#0F172A',
    },

    statLabel: {
      fontSize: 11,
      color: '#64748B',
      marginTop: 4,
      textAlign:
        'center',
    },

    exportButton: {
      flexDirection:
        'row',
      alignItems:
        'center',
      backgroundColor:
        '#16A34A',
      borderRadius: 17,
      padding: 17,
      marginBottom: 12,
    },

    importButton: {
      flexDirection:
        'row',
      alignItems:
        'center',
      backgroundColor:
        '#2563EB',
      borderRadius: 17,
      padding: 17,
    },

    buttonContent: {
      flex: 1,
      marginLeft: 13,
    },

    exportTitle: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '800',
    },

    exportSubtitle: {
      color: '#DCFCE7',
      fontSize: 12,
      marginTop: 3,
    },

    importTitle: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '800',
    },

    importSubtitle: {
      color: '#DBEAFE',
      fontSize: 12,
      marginTop: 3,
    },

    warning: {
      flexDirection:
        'row',
      backgroundColor:
        '#EFF6FF',
      borderRadius: 16,
      padding: 16,
      marginTop: 18,
    },

    warningText: {
      flex: 1,
      color: '#475569',
      lineHeight: 19,
      marginLeft: 10,
      fontSize: 13,
    },

    loadingOverlay: {
      position:
        'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor:
        'rgba(15, 23, 42, 0.35)',
      alignItems:
        'center',
      justifyContent:
        'center',
    },

    loadingBox: {
      backgroundColor:
        '#FFFFFF',
      borderRadius: 18,
      paddingVertical: 25,
      paddingHorizontal: 35,
      alignItems:
        'center',
    },

    loadingText: {
      color: '#0F172A',
      fontWeight: '700',
      marginTop: 12,
    },

    alertOverlay: {
      flex: 1,
      backgroundColor:
        'rgba(15, 23, 42, 0.45)',
      alignItems:
        'center',
      justifyContent:
        'center',
      paddingHorizontal: 25,
    },

    alertBox: {
      width: '100%',
      maxWidth: 420,
      backgroundColor:
        '#FFFFFF',
      borderRadius: 24,
      padding: 24,
      alignItems:
        'center',
      shadowColor:
        '#000000',
      shadowOffset: {
        width: 0,
        height: 8,
      },
      shadowOpacity: 0.18,
      shadowRadius: 20,
      elevation: 10,
    },

    alertIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems:
        'center',
      justifyContent:
        'center',
      marginBottom: 16,
    },

    alertTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: '#0F172A',
      textAlign:
        'center',
      marginBottom: 9,
    },

    alertMessage: {
      fontSize: 14,
      lineHeight: 21,
      color: '#64748B',
      textAlign:
        'center',
      marginBottom: 22,
    },

    alertButtons: {
      width: '100%',
      flexDirection:
        'row',
      gap: 10,
    },

    alertCancelButton: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      backgroundColor:
        '#F1F5F9',
      alignItems:
        'center',
      justifyContent:
        'center',
      paddingHorizontal: 16,
    },

    alertCancelText: {
      color: '#475569',
      fontSize: 14,
      fontWeight: '800',
    },

    alertConfirmButton: {
      minHeight: 48,
      borderRadius: 14,
      alignItems:
        'center',
      justifyContent:
        'center',
      paddingHorizontal: 20,
    },

    alertConfirmText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
  });