import Swal, { type SweetAlertOptions } from 'sweetalert2';

export interface SergapTheme {
  background: string;
  color: string;
}

export const getSergapTheme = (): SergapTheme => {
  const isDark = document.documentElement.classList.contains('dark');
  return {
    background: isDark ? '#1e293b' : '#ffffff',
    color: isDark ? '#f8fafc' : '#0f172a',
  };
};

// Mixin toast global (analog dengan `const sergapToast = Swal.mixin({...})` di Blade)
export const sergapToast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  didOpen: (toast: HTMLElement) => {
    toast.onmouseenter = Swal.stopTimer;
    toast.onmouseleave = Swal.resumeTimer;
  },
});

// ---- Helper siap pakai ----
export const fireSuccess = (title: string) =>
  sergapToast.fire({ ...getSergapTheme(), icon: 'success', title });

export const fireInfo = (title: string) =>
  sergapToast.fire({ ...getSergapTheme(), icon: 'info', title });

export const fireError = (text: string, title = 'Gagal') =>
  Swal.fire({
    ...getSergapTheme(),
    icon: 'error',
    title,
    text,
    confirmButtonColor: '#059669',
    confirmButtonText: 'Mengerti',
  } as SweetAlertOptions);

export const fireWarning = (text: string, title = 'Perhatian') =>
  Swal.fire({
    ...getSergapTheme(),
    icon: 'warning',
    title,
    text,
    confirmButtonColor: '#059669',
    confirmButtonText: 'Mengerti',
  } as SweetAlertOptions);

export const fireValidationErrors = (
  errors: string[],
  title = 'Periksa Kembali'
) =>
  Swal.fire({
    ...getSergapTheme(),
    icon: 'error',
    title,
    html: errors.join('<br>'),
    confirmButtonColor: '#059669',
    confirmButtonText: 'Mengerti',
  } as SweetAlertOptions);

export default Swal;