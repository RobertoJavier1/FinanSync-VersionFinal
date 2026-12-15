// Tipos de la base de datos, escritos a mano a partir de
// supabase/migrations/0001_schema_inicial.sql
//
// Sirven para que el cliente de Supabase sepa qué columnas existen y de qué
// tipo son: si alguien renombra una columna en el SQL y no aquí, TypeScript
// avisa en el build en lugar de fallar en producción.
//
// Se pueden regenerar con:
//   npx supabase gen types typescript --project-id <ref> > lib/supabase/types.ts

export type TipoTransaccion = 'income' | 'expense'

// valor de una columna jsonb
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      usuarios: {
        Row: {
          id_usuario: string
          nombre: string | null
          email: string | null
          moneda: string
          notif_presupuesto: boolean
          notif_metas: boolean
          notif_ia: boolean
          notif_reporte_mensual: boolean
          creado_en: string
        }
        Insert: {
          id_usuario: string
          nombre?: string | null
          email?: string | null
          moneda?: string
          notif_presupuesto?: boolean
          notif_metas?: boolean
          notif_ia?: boolean
          notif_reporte_mensual?: boolean
        }
        Update: {
          nombre?: string | null
          email?: string | null
          moneda?: string
          notif_presupuesto?: boolean
          notif_metas?: boolean
          notif_ia?: boolean
          notif_reporte_mensual?: boolean
        }
        Relationships: []
      }
      categorias: {
        Row: {
          id_categoria: string
          id_usuario: string
          nombre: string
          creado_en: string
        }
        Insert: {
          id_categoria?: string
          id_usuario: string
          nombre: string
        }
        Update: {
          nombre?: string
        }
        Relationships: []
      }
      transacciones: {
        Row: {
          id_transaccion: string
          id_usuario: string
          id_categoria: string | null
          descripcion: string
          fecha: string // date en formato "YYYY-MM-DD"
          monto: number
          tipo: TipoTransaccion
          moneda_origen: string
          factura_path: string | null
          creado_en: string
        }
        Insert: {
          id_transaccion?: string
          id_usuario: string
          id_categoria?: string | null
          descripcion: string
          fecha: string
          monto: number
          tipo: TipoTransaccion
          moneda_origen?: string
          factura_path?: string | null
        }
        Update: {
          id_categoria?: string | null
          descripcion?: string
          fecha?: string
          monto?: number
          tipo?: TipoTransaccion
          moneda_origen?: string
          factura_path?: string | null
        }
        Relationships: []
      }
      metas: {
        Row: {
          id_meta: string
          id_usuario: string
          nombre: string
          objetivo: number
          monto_actual: number
          fecha_limite: string | null
          color: string
          icono: string
          moneda_origen: string
          creado_en: string
        }
        Insert: {
          id_meta?: string
          id_usuario: string
          nombre: string
          objetivo?: number
          monto_actual?: number
          fecha_limite?: string | null
          color?: string
          icono?: string
          moneda_origen?: string
        }
        Update: {
          nombre?: string
          objetivo?: number
          monto_actual?: number
          fecha_limite?: string | null
          color?: string
          icono?: string
          moneda_origen?: string
        }
        Relationships: []
      }
      presupuestos: {
        Row: {
          id_presupuesto: string
          id_usuario: string
          id_categoria: string
          limite_mensual: number
          mes: number
          anio: number
          color: string
          icono: string
          moneda_origen: string
          creado_en: string
        }
        Insert: {
          id_presupuesto?: string
          id_usuario: string
          id_categoria: string
          limite_mensual?: number
          mes: number
          anio: number
          color?: string
          icono?: string
          moneda_origen?: string
        }
        Update: {
          id_categoria?: string
          limite_mensual?: number
          mes?: number
          anio?: number
          color?: string
          icono?: string
          moneda_origen?: string
        }
        Relationships: []
      }
      // migracion 0007; solo se escribe con la funcion consumir_uso_ia
      uso_ia: {
        Row: {
          id_usuario: string
          fecha: string
          tipo: 'chat' | 'factura' | 'perspectivas'
          cantidad: number
        }
        Insert: never
        Update: never
        Relationships: []
      }
      // migracion 0009; la escribe /api/perspectivas
      perspectivas_guardadas: {
        Row: {
          id_usuario: string
          huella: string
          perspectivas: Json
          generado_en: string
        }
        Insert: {
          id_usuario: string
          huella: string
          perspectivas: Json
          generado_en?: string
        }
        Update: {
          huella?: string
          perspectivas?: Json
          generado_en?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      eliminar_mi_cuenta: {
        Args: Record<string, never>
        Returns: undefined
      }
      consumir_uso_ia: {
        Args: { p_tipo: string }
        Returns: {
          permitido: boolean
          usados: number
          limite: number
        }[]
      }
      // migracion 0008
      resumen_saldo_total: {
        Args: Record<string, never>
        Returns: {
          tipo: TipoTransaccion
          moneda_origen: string
          total: number
        }[]
      }
      // migracion 0011
      aportar_a_meta: {
        Args: {
          p_id_meta: string
          p_monto: number
          p_moneda: string
          p_monto_meta: number
          p_fecha: string
        }
        Returns: number
      }
      // migracion 0010
      gasto_por_categoria: {
        Args: { p_anio: number; p_mes: number }
        Returns: {
          id_categoria: string
          moneda_origen: string
          total: number
        }[]
      }
      reporte_comparativa_mensual: {
        Args: { p_meses?: number }
        Returns: {
          anio: number
          mes: number
          tipo: TipoTransaccion
          moneda_origen: string
          total: number
        }[]
      }
      reporte_promedio_categoria: {
        Args: { p_meses?: number }
        Returns: {
          id_categoria: string
          nombre_categoria: string
          moneda_origen: string
          total_gastado: number
          meses_con_movimiento: number
          promedio_mensual: number
        }[]
      }
    }
    Enums: {
      tipo_transaccion: TipoTransaccion
    }
    CompositeTypes: Record<string, never>
  }
}
