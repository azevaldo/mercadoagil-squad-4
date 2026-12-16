import { ErroHttp } from '../middlewares/erros.js';
import { Pedido } from '../models/sequelize/index.js';
import { buscarClienteAutenticado } from './pedidoTransacaoService.js';

const camposResumo = [
  'id',
  'status',
  'subtotal',
  'desconto',
  'frete',
  'tributos',
  'total',
  'data_criacao',
];

// O JWT identifica o usuário. A propriedade do pedido usa o ID do cliente.
async function filtroDeAcesso(usuario) {
  if (usuario.papel === 'admin') return {};
  const cliente = await buscarClienteAutenticado(usuario.id);
  return { cliente_id: cliente.id };
}

function resumoPedido(pedido) {
  return {
    id: pedido.id,
    status: pedido.status,
    subtotal: Number(pedido.subtotal),
    descontos: Number(pedido.desconto),
    frete: Number(pedido.frete),
    tributos: Number(pedido.tributos),
    total: Number(pedido.total),
    dataCriacao: pedido.data_criacao,
  };
}

export async function listarPedidos(usuario) {
  const pedidos = await Pedido.findAll({
    attributes: camposResumo,
    where: await filtroDeAcesso(usuario),
    order: [
      ['data_criacao', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return pedidos.map(resumoPedido);
}

export async function buscarPedidoPorId(usuario, pedidoId) {
  const filtro = await filtroDeAcesso(usuario);
  const pedido = await Pedido.findOne({
    where: { id: pedidoId, ...filtro },
    attributes: camposResumo,
    include: [
      {
        association: 'itens',
        attributes: ['produto_id', 'quantidade', 'preco_unitario'],
      },
    ],
  });
  // Distingue 403 de 404 sem carregar valores ou itens de outro cliente.
  if (!pedido && usuario.papel !== 'admin') {
    const existente = await Pedido.findByPk(pedidoId, { attributes: ['id'] });
    if (existente) {
      throw new ErroHttp(
        403,
        'Você não tem permissão para acessar este pedido.',
      );
    }
  }
  if (!pedido) throw new ErroHttp(404, 'Pedido não encontrado.');

  return {
    ...resumoPedido(pedido),
    itens: pedido.itens.map((item) => ({
      produtoId: item.produto_id,
      quantidade: item.quantidade,
      precoUnitario: Number(item.preco_unitario),
    })),
  };
}
