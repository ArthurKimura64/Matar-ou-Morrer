import { useToastContext } from "../context/ToastContext"

export const useToast = () => {
  const ctx = useToastContext()
  if (!ctx) {
    throw new Error("useToast deve ser usado dentro de um <ToastProvider>.")
  }
  return { showToast: ctx.showToast, hideToast: ctx.hideToast }
}
