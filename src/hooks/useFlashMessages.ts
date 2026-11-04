import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  fireSuccess,
  fireInfo,
  fireError,
  fireWarning,
  fireValidationErrors,
} from '../utils/swal';

/**
 * Membaca ?success= / ?info= / ?error= / ?warning= / ?errors[]=
 * lalu tampilkan SweetAlert sesuai tipe, dan bersihkan query setelahnya.
 *
 * Contoh redirect dari sisi Laravel:
 *   return redirect('/dashboard?success=Data berhasil disimpan');
 * atau dari React:
 *   navigate(`/dashboard?success=${encodeURIComponent('Data disimpan!')}`);
 */
export default function useFlashMessages(): void {
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const success = searchParams.get('success');
    const info = searchParams.get('info');
    const error = searchParams.get('error');
    const warning = searchParams.get('warning');
    const errors = searchParams.getAll('errors'); // ?errors[]=a&errors[]=b

    if (success) fireSuccess(success);
    if (info) fireInfo(info);
    if (error) fireError(error);
    if (warning) fireWarning(warning);
    if (errors.length) fireValidationErrors(errors);

    if (success || info || error || warning || errors.length) {
      // Bersihkan query agar tidak muncul lagi saat refresh
      const next = new URLSearchParams(searchParams);
      ['success', 'info', 'error', 'warning', 'errors'].forEach((k) =>
        next.delete(k)
      );
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);
}