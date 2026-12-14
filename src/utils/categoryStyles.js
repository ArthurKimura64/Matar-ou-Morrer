export const CATEGORY_STYLES = {
  danger: {
    border: 'border-kod-danger',
    text: 'text-kod-danger',
    btnSolid: 'kod-btn-danger',
    btnOutline: 'kod-btn-outline border-kod-danger text-kod-danger hover:bg-kod-danger/15',
    badge: 'bg-kod-danger text-white',
    rgb: 'var(--kod-danger-rgb)'
  },
  success: {
    border: 'border-kod-success',
    text: 'text-kod-success',
    btnSolid: 'kod-btn-success',
    btnOutline: 'kod-btn-outline border-kod-success text-kod-success hover:bg-kod-success/15',
    badge: 'bg-kod-success text-white',
    rgb: 'var(--kod-success-rgb)'
  },
  info: {
    border: 'border-kod-info',
    text: 'text-kod-info',
    btnSolid: 'kod-btn-info',
    btnOutline: 'kod-btn-outline border-kod-info text-kod-info hover:bg-kod-info/15',
    badge: 'bg-kod-info text-zinc-950',
    rgb: 'var(--kod-info-rgb)'
  },
  primary: {
    border: 'border-kod-primary',
    text: 'text-kod-primary',
    btnSolid: 'kod-btn-primary',
    btnOutline: 'kod-btn-outline border-kod-primary text-kod-primary hover:bg-kod-primary/15',
    badge: 'bg-kod-primary text-white',
    rgb: 'var(--kod-primary-rgb)'
  },
  warning: {
    border: 'border-kod-warning',
    text: 'text-kod-warning',
    btnSolid: 'kod-btn-warning',
    btnOutline: 'kod-btn-outline border-kod-warning text-kod-warning hover:bg-kod-warning/15',
    badge: 'bg-kod-warning text-zinc-950',
    rgb: 'var(--kod-warning-rgb)'
  },
  secondary: {
    border: 'border-kod-border',
    text: 'text-kod-muted',
    btnSolid: 'kod-btn-secondary',
    btnOutline: 'kod-btn-secondary',
    badge: 'bg-kod-sec text-kod-main',
    rgb: 'var(--kod-secondary-rgb)'
  }
};

export function getCategoryStyle(color) {
  return CATEGORY_STYLES[color] || CATEGORY_STYLES.secondary;
}