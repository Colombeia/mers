// supabase/functions/send-2fa-code/index.ts
// Edge Function de Supabase para generar y enviar código 2FA por email
// Deploy: supabase functions deploy send-2fa-code

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Crear cliente con el JWT del usuario (para RLS)
    const authHeader = req.headers.get('authorization') ?? '';
    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { authorization: authHeader } } }
    );

    // Crear cliente admin para operaciones privilegiadas
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verificar usuario autenticado
    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'No autorizado' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;
    const userEmail = user.email;

    if (!userEmail) {
      return new Response(
        JSON.stringify({ error: 'El usuario no tiene email registrado' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generar código de 6 dígitos
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Hashear el código con SHA-256
    const encoder = new TextEncoder();
    const data = encoder.encode(code);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const codeHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Expiración: 5 minutos
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    // Eliminar códigos anteriores del usuario (limpieza)
    await supabaseAdmin
      .from('two_factor_codes')
      .delete()
      .eq('user_id', userId);

    // Guardar nuevo código hasheado
    const { error: insertError } = await supabaseAdmin
      .from('two_factor_codes')
      .insert({ user_id: userId, code_hash: codeHash, expires_at: expiresAt });

    if (insertError) {
      console.error('Error al guardar código:', insertError);
      return new Response(
        JSON.stringify({ error: 'Error al generar código de verificación' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Enviar email via Resend
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('EMAIL_FROM') ?? 'Xerkka <no-reply@xerkka.com>';

    if (!resendApiKey) {
      console.error('RESEND_API_KEY no configurada');
      return new Response(
        JSON.stringify({ error: 'Configuración de email faltante' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const emailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [userEmail],
        subject: 'Tu código de verificación Xerkka',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;">
            <h2 style="color:#ea580c;">Verificación de dos factores</h2>
            <p>Usa el siguiente código para iniciar sesión en Xerkka:</p>
            <div style="background:#f1f5f9;border-radius:8px;padding:24px;text-align:center;margin:24px 0;">
              <span style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#1e293b;">${code}</span>
            </div>
            <p style="color:#64748b;font-size:14px;">Este código expira en <strong>5 minutos</strong>.</p>
            <p style="color:#64748b;font-size:14px;">Si no intentaste iniciar sesión, ignora este mensaje.</p>
          </div>
        `,
      }),
    });

    const emailResult = await emailRes.json();

    if (!emailRes.ok || emailResult.error) {
      console.error('Error al enviar email:', emailResult);
      return new Response(
        JSON.stringify({ error: 'No se pudo enviar el código por email' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true, message: 'Código enviado al correo registrado' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error inesperado:', err);
    return new Response(
      JSON.stringify({ error: 'Error interno del servidor' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
