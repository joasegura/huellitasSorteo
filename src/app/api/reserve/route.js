import { NextResponse } from 'next/server';
import { getTakenNumbers, addReserva } from '@/lib/googleSheets';

export async function POST(request) {
  try {
    const body = await request.json();
    const { nombre, telefono, numeros, fileData, fileName, fileMimeType } = body;

    // Validación básica de entrada
    if (!nombre || !nombre.trim()) {
      return NextResponse.json({ success: false, error: 'El nombre es obligatorio.' }, { status: 400 });
    }
    if (!telefono || !telefono.trim()) {
      return NextResponse.json({ success: false, error: 'El teléfono es obligatorio.' }, { status: 400 });
    }
    if (!numeros || (Array.isArray(numeros) && numeros.length === 0)) {
      return NextResponse.json({ success: false, error: 'Debes seleccionar al menos un número.' }, { status: 400 });
    }
    if (!fileData || !fileName) {
      return NextResponse.json({ success: false, error: 'El comprobante de pago es obligatorio.' }, { status: 400 });
    }

    // Normalizar números solicitados a un array de enteros
    let requestedNums = [];
    if (Array.isArray(numeros)) {
      requestedNums = numeros.map(n => parseInt(n)).filter(n => !isNaN(n));
    } else if (typeof numeros === 'string') {
      requestedNums = numeros.split(',').map(n => parseInt(n.trim())).filter(n => !isNaN(n));
    } else if (typeof numeros === 'number') {
      requestedNums = [numeros];
    }

    if (requestedNums.length === 0) {
      return NextResponse.json({ success: false, error: 'Formato de números no válido.' }, { status: 400 });
    }

    // Obtener números ya tomados para evitar reservas duplicadas (concurrencia)
    const taken = await getTakenNumbers();
    const takenSet = new Set(taken);

    const duplicateNums = requestedNums.filter(n => takenSet.has(n));
    if (duplicateNums.length > 0) {
      return NextResponse.json({
        success: false,
        error: `Los siguientes números ya han sido reservados por otro usuario: ${duplicateNums.map(n => `#${n}`).join(', ')}. Por favor, selecciona otros números e intenta nuevamente.`,
        code: 'NUMBERS_TAKEN',
        taken: duplicateNums
      }, { status: 400 });
    }

    // Cargar constantes de configuración
    const price = parseInt(process.env.NEXT_PUBLIC_TICKET_PRICE) || 1000;
    const cantidad = requestedNums.length;
    const total = cantidad * price;

    // Guardar reserva en Google Sheets
    const result = await addReserva({
      nombre: nombre.trim(),
      telefono: telefono.trim(),
      numeros: requestedNums,
      cantidad,
      total,
      fileData,
      fileName,
      fileMimeType
    });

    return NextResponse.json({
      success: true,
      message: 'Reserva registrada con éxito.',
      id: result.id
    });
  } catch (error) {
    console.error('Error en API /api/reserve:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Ocurrió un error al procesar tu reserva. Inténtalo más tarde.' },
      { status: 500 }
    );
  }
}
