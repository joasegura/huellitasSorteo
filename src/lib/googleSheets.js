/**
 * Módulo de integración con Google Sheets mediante un Google Apps Script Web App.
 * Este enfoque simplifica la configuración al evitar el uso de cuentas de servicio de Google Cloud.
 */

/**
 * Obtiene el listado de números que ya están reservados (ocupados).
 */
export async function getTakenNumbers() {
  const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
  if (!scriptUrl || scriptUrl.includes('TU_WEB_APP_URL_AQUI')) {
    console.warn('GOOGLE_SCRIPT_URL no configurado en .env.local. Retornando lista vacía.');
    return [];
  }

  try {
    // Realizamos una petición GET al Web App de Google Apps Script
    const res = await fetch(scriptUrl, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Cache-Control': 'no-cache',
      },
      cache: 'no-store'
    });

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    if (data.success) {
      return data.taken || [];
    }
    console.error('Error devuelto por Apps Script:', data.error);
    return [];
  } catch (error) {
    console.error('Error al leer números reservados de Apps Script:', error);
    return [];
  }
}

/**
 * Agrega una nueva reserva a la hoja de cálculo.
 */
export async function addReserva({ nombre, telefono, numeros, fileData, fileName, fileMimeType }) {
  const scriptUrl = process.env.GOOGLE_SCRIPT_URL;
  if (!scriptUrl || scriptUrl.includes('TU_WEB_APP_URL_AQUI')) {
    throw new Error('GOOGLE_SCRIPT_URL no configurado en .env.local.');
  }

  try {
    // Realizamos una petición POST al Web App de Google Apps Script
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        nombre,
        telefono,
        numeros,
        fileData,
        fileName,
        fileMimeType
      }),
      redirect: 'follow' // Muy importante: Apps Script redirige la respuesta POST
    });

    if (!res.ok) {
      throw new Error(`HTTP error! status: ${res.status}`);
    }

    const data = await res.json();
    if (data.success) {
      return { id: data.id, status: 'success' };
    } else {
      throw new Error(data.error || 'Error al procesar la reserva en la hoja.');
    }
  } catch (error) {
    console.error('Error al enviar reserva a Apps Script:', error);
    throw error;
  }
}
