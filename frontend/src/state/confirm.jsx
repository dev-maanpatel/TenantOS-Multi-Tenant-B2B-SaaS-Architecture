import { createContext, useCallback, useContext, useRef, useState } from "react";
import Modal from "../components/Modal.jsx";

const ConfirmContext = createContext(null);

// const confirm = useConfirm();
// if (await confirm({ title, message, confirmLabel, danger: true })) { ... }
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolver.current = resolve;
    setRequest(options);
  }), []);

  function close(result) {
    resolver.current?.(result);
    resolver.current = null;
    setRequest(null);
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <Modal title={request.title} onClose={() => close(false)} size="sm"
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => close(false)}>Cancel</button>
              <button className={`btn ${request.danger ? "btn-danger" : "btn-primary"}`} autoFocus
                onClick={() => close(true)}>{request.confirmLabel ?? "Confirm"}</button>
            </>
          }>
          <p className="muted">{request.message}</p>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
