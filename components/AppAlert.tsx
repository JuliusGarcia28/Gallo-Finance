import { useEffect, useRef } from 'react';

import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';

export type AlertType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info';

export type AlertButton = {
  text: string;
  onPress?: () => void | Promise<void>;
  variant?: 'primary' | 'secondary' | 'danger';
};

export type AppAlertProps = {
  visible: boolean;
  type?: AlertType;
  title: string;
  message?: string;
  buttons?: AlertButton[];
  onClose: () => void;
  closeOnBackdrop?: boolean;
};

const ALERT_CONFIG: Record<
  AlertType,
  {
    icon: keyof typeof MaterialCommunityIcons.glyphMap;
    color: string;
    background: string;
  }
> = {
  success: {
    icon: 'check-circle',
    color: '#16A34A',
    background: '#DCFCE7',
  },

  error: {
    icon: 'close-circle',
    color: '#DC2626',
    background: '#FEE2E2',
  },

  warning: {
    icon: 'alert-circle',
    color: '#D97706',
    background: '#FEF3C7',
  },

  info: {
    icon: 'information',
    color: '#2563EB',
    background: '#DBEAFE',
  },
};

export default function AppAlert({
  visible,
  type = 'info',
  title,
  message,
  buttons = [],
  onClose,
  closeOnBackdrop = false,
}: AppAlertProps) {
  const scale = useRef(
    new Animated.Value(0.85)
  ).current;

  const opacity = useRef(
    new Animated.Value(0)
  ).current;

  const currentConfig =
    ALERT_CONFIG[type];

  useEffect(() => {
    if (visible) {
      scale.setValue(0.85);
      opacity.setValue(0);

      Animated.parallel([
        Animated.spring(scale, {
          toValue: 1,
          useNativeDriver: true,
          tension: 80,
          friction: 8,
        }),

        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [
    visible,
    opacity,
    scale,
  ]);

  const finalButtons =
    buttons.length > 0
      ? buttons
      : [
          {
            text: 'Aceptar',
            variant: 'primary' as const,
            onPress: onClose,
          },
        ];

  const handleButtonPress = async (
    button: AlertButton
  ) => {
    try {
      await button.onPress?.();
    } finally {
      onClose();
    }
  };

  const handleBackdropPress = () => {
    if (closeOnBackdrop) {
      onClose();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
        />

        <Animated.View
          style={[
            styles.card,
            {
              opacity,
              transform: [
                {
                  scale,
                },
              ],
            },
          ]}
        >
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor:
                  currentConfig.background,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={currentConfig.icon}
              size={42}
              color={currentConfig.color}
            />
          </View>

          <Text style={styles.title}>
            {title}
          </Text>

          {message ? (
            <Text style={styles.message}>
              {message}
            </Text>
          ) : null}

          <View style={styles.buttons}>
            {finalButtons.map(
              (button, index) => {
                const variant =
                  button.variant ??
                  'primary';

                return (
                  <TouchableOpacity
                    key={`${button.text}-${index}`}
                    activeOpacity={0.8}
                    onPress={() =>
                      handleButtonPress(
                        button
                      )
                    }
                    style={[
                      styles.button,

                      variant ===
                        'primary' &&
                        styles.primaryButton,

                      variant ===
                        'secondary' &&
                        styles.secondaryButton,

                      variant ===
                        'danger' &&
                        styles.dangerButton,
                    ]}
                  >
                    <Text
                      style={[
                        styles.buttonText,

                        variant ===
                          'secondary' &&
                          styles.secondaryButtonText,
                      ]}
                    >
                      {button.text}
                    </Text>
                  </TouchableOpacity>
                );
              }
            )}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor:
      'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  card: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 12,
    },
    shadowOpacity: 0.22,
    shadowRadius: 28,

    elevation: 14,
  },

  iconContainer: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },

  title: {
    color: '#0F172A',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },

  message: {
    color: '#64748B',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
  },

  buttons: {
    width: '100%',
    gap: 10,
    marginTop: 25,
  },

  button: {
    width: '100%',
    minHeight: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },

  primaryButton: {
    backgroundColor: '#2563EB',
  },

  dangerButton: {
    backgroundColor: '#DC2626',
  },

  secondaryButton: {
    backgroundColor: '#E2E8F0',
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },

  secondaryButtonText: {
    color: '#475569',
  },
});