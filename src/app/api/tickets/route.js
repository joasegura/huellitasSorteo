import { NextResponse } from 'next/server';
import { getTakenNumbers } from '@/lib/googleSheets';

export const dynamic = 'force-dynamic'; // Desactivar almacenamiento en caché estático

export async function GET() {
  try {
    const taken = await getTakenNumbers();
    return NextResponse.json({ success: true, taken });
  } catch (error) {
    console.error('Error en API /api/tickets:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Error al obtener los números ocupados.' },
      { status: 500 }
    );
  }
}
