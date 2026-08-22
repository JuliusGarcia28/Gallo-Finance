import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';

import AppAlert, {
  AlertButton,
  AlertType,
} from './AppAlert';

type ShowAlertOptions = {
  type?: AlertType;
  title: string;
  message?: string;
  buttons?: AlertButton[];
  closeOnBackdrop?: boolean;
};

type ConfirmOptions = {
  type?: AlertType;
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
};

type AppAlertContextValue = {
  showAlert: (
    options: ShowAlertOptions
  ) => void;

  success: (
    title: string,
    message?: string
  ) => void;

  error: (
    title: string,
    message?: string
  ) => void;

  warning: (
    title: string,
    message?: string
  ) => void;

  info: (
    title: string,
    message?: string
  ) => void;

  confirm: (
    options: ConfirmOptions
  ) => Promise<boolean>;

  hideAlert: () => void;
};

type AlertState = {
  visible: boolean;
  type: AlertType;
  title: string;
  message?: string;
  buttons: AlertButton[];
  closeOnBackdrop: boolean;
};

type ConfirmResolver = (
  value: boolean
) => void;

const AppAlertContext =
  createContext<
    AppAlertContextValue | undefined
  >(undefined);

const initialState: AlertState = {
  visible: false,
  type: 'info',
  title: '',
  message: undefined,
  buttons: [],
  closeOnBackdrop: false,
};

export function AlertProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [alert, setAlert] =
    useState<AlertState>(
      initialState
    );

  const confirmResolver =
    useRef<ConfirmResolver | null>(
      null
    );

  const hideAlert = useCallback(() => {
    setAlert((current) => ({
      ...current,
      visible: false,
    }));
  }, []);

  const showAlert = useCallback(
    (options: ShowAlertOptions) => {
      setAlert({
        visible: true,
        type: options.type ?? 'info',
        title: options.title,
        message: options.message,
        buttons: options.buttons ?? [],
        closeOnBackdrop:
          options.closeOnBackdrop ??
          false,
      });
    },
    []
  );

  const success = useCallback(
    (
      title: string,
      message?: string
    ) => {
      showAlert({
        type: 'success',
        title,
        message,
      });
    },
    [showAlert]
  );

  const error = useCallback(
    (
      title: string,
      message?: string
    ) => {
      showAlert({
        type: 'error',
        title,
        message,
      });
    },
    [showAlert]
  );

  const warning = useCallback(
    (
      title: string,
      message?: string
    ) => {
      showAlert({
        type: 'warning',
        title,
        message,
      });
    },
    [showAlert]
  );

  const info = useCallback(
    (
      title: string,
      message?: string
    ) => {
      showAlert({
        type: 'info',
        title,
        message,
      });
    },
    [showAlert]
  );

  const confirm = useCallback(
    (
      options: ConfirmOptions
    ): Promise<boolean> => {
      return new Promise(
        (resolve) => {
          confirmResolver.current =
            resolve;

          setAlert({
            visible: true,
            type:
              options.type ??
              'warning',

            title: options.title,

            message:
              options.message,

            closeOnBackdrop: false,

            buttons: [
              {
                text:
                  options.cancelText ??
                  'Cancelar',

                variant:
                  'secondary',

                onPress: () => {
                  confirmResolver.current?.(
                    false
                  );

                  confirmResolver.current =
                    null;
                },
              },

              {
                text:
                  options.confirmText ??
                  'Confirmar',

                variant:
                  options.type ===
                  'error'
                    ? 'danger'
                    : 'primary',

                onPress: () => {
                  confirmResolver.current?.(
                    true
                  );

                  confirmResolver.current =
                    null;
                },
              },
            ],
          });
        }
      );
    },
    []
  );

  const contextValue: AppAlertContextValue =
    {
      showAlert,
      success,
      error,
      warning,
      info,
      confirm,
      hideAlert,
    };

  const handleClose = () => {
    if (confirmResolver.current) {
      confirmResolver.current(false);
      confirmResolver.current =
        null;
    }

    hideAlert();
  };

  return (
    <AppAlertContext.Provider
      value={contextValue}
    >
      {children}

      <AppAlert
        visible={alert.visible}
        type={alert.type}
        title={alert.title}
        message={alert.message}
        buttons={alert.buttons}
        closeOnBackdrop={
          alert.closeOnBackdrop
        }
        onClose={handleClose}
      />
    </AppAlertContext.Provider>
  );
}

export function useAppAlert() {
  const context = useContext(
    AppAlertContext
  );

  if (!context) {
    throw new Error(
      'useAppAlert debe utilizarse dentro de un AlertProvider.'
    );
  }

  return context;
}