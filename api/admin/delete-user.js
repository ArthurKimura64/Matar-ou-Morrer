const { verifyAdmin, getServiceClient } = require('./_middleware');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const auth = await verifyAdmin(req);
  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const { userId } = req.body || {};

  if (!userId || typeof userId !== 'string') {
    return res.status(400).json({ error: 'userId é obrigatório' });
  }

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(userId)) {
    return res.status(400).json({ error: 'userId inválido (deve ser UUID)' });
  }

  if (userId === auth.user.id) {
    return res.status(400).json({ error: 'Não é possível deletar sua própria conta' });
  }

  try {
    const serviceClient = getServiceClient();

    // Não permitir deletar outro administrador
    const { data: isTargetAdmin, error: targetAdminErr } = await serviceClient
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (targetAdminErr) throw targetAdminErr;

    if (isTargetAdmin) {
      return res.status(403).json({ error: 'Não é possível deletar um administrador' });
    }

    const { data: targetProfile } = await serviceClient
      .from('user_profiles')
      .select('display_name')
      .eq('id', userId)
      .maybeSingle();

    // 1. Deleta primeiro no Auth (as FKs ON DELETE CASCADE/SET NULL cuidam do perfil, stats e histórico)
    const { error: deleteErr } = await serviceClient.auth.admin.deleteUser(userId);
    if (deleteErr) {
      return res.status(400).json({ error: deleteErr.message || 'Falha ao excluir conta no Auth' });
    }

    // 2. Só remove das salas depois que a exclusão da conta teve sucesso
    await serviceClient.from('players').delete().eq('user_id', userId);

    // 3. Registra no log de auditoria
    const { error: auditErr } = await serviceClient.from('admin_audit_log').insert({
      admin_user_id: auth.user.id,
      action: 'delete_user',
      target_user_id: userId,
      details: { display_name: targetProfile?.display_name || null }
    });
    if (auditErr) {
      console.warn('Falha ao registrar delete_user em admin_audit_log:', auditErr.message);
    }

    return res.status(200).json({
      success: true,
      userId
    });
  } catch (err) {
    console.error('Erro ao deletar usuário:', err);
    return res.status(500).json({
      error: 'Erro interno do servidor ao deletar usuário'
    });
  }
};
