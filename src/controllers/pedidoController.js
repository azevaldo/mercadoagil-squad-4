import { ErroHttp } from '../middlewares/erros.js';

function idUsuarioAutenticado(req) {
  const usuario = req.usuario;
  if (
    !Number.isInteger(usuario?.id) ||
    usuario.id < 1 ||
    usuario.id > 2147483647
  ) {
    throw new ErroHttp(401, 'Autenticação necessária.');
  }
  return usuario.id;
}

async function contextoPedido(req) {
  const usuarioId = idUsuarioAutenticado(req);
  const servico = await import('../services/pedidoTransacaoService.js');
  const cliente = await servico.buscarClienteAutenticado(usuarioId);
  return { servico, cliente, pedidoId: req.params.pedidoId };
}

export async function criarPedido(req, res) {
  const usuarioId = idUsuarioAutenticado(req);
  const servico = await import('../services/pedidoTransacaoService.js');
  const cliente = await servico.buscarClienteAutenticado(usuarioId);
  const pedido = await servico.criarPedido(cliente, req.body);
  return res.status(201).json(pedido);
}

export async function confirmarPedido(req, res) {
  const { servico, cliente, pedidoId } = await contextoPedido(req);
  const pedido = await servico.confirmarPedido(
    pedidoId,
    cliente.id,
    servico.regiaoDoCliente(cliente),
  );
  return res.status(200).json(pedido);
}

export async function aplicarCupom(req, res) {
  const { servico, cliente, pedidoId } = await contextoPedido(req);
  const pedido = await servico.aplicarCupom(pedidoId, cliente, req.body.codigo);
  return res.status(200).json(pedido);
}

export async function cancelarPedido(req, res) {
  const { servico, cliente, pedidoId } = await contextoPedido(req);
  const pedido = await servico.cancelarPedido(pedidoId, cliente.id);
  return res.status(200).json(pedido);
}

export async function listarPedidos(req, res) {
  idUsuarioAutenticado(req);
  const servico = await import('../services/pedidoConsultaService.js');
  const pedidos = await servico.listarPedidos(req.usuario);
  return res.status(200).json(pedidos);
}

export async function buscarPedidoPorId(req, res) {
  idUsuarioAutenticado(req);
  const servico = await import('../services/pedidoConsultaService.js');
  const pedido = await servico.buscarPedidoPorId(
    req.usuario,
    req.params.pedidoId,
  );
  return res.status(200).json(pedido);
}
