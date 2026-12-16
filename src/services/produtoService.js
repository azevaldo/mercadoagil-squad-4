import {
  Produto,
  Vendedor,
  Categoria,
  Pedido,
  ItemPedido,
} from '../models/sequelize/index.js';
import { ErroHttp } from '../middlewares/erros.js';
import { sequelize } from '../config/db.js';

export async function listarProdutos() {
  return await Produto.findAll({
    where: {
      ativo: true,
    },
    order: [['id', 'ASC']],
  });
}

export async function buscarProdutoPorId(id) {
  const produto = await Produto.findOne({
    where: {
      id,
      ativo: true,
    },
  });

  if (!produto) {
    throw new ErroHttp(404, 'Produto não encontrado.');
  }

  return produto;
}

async function buscarVendedorPorUsuario(usuarioId) {
  const vendedor = await Vendedor.findOne({
    where: {
      usuario_id: usuarioId,
    },
  });

  if (!vendedor) {
    throw new ErroHttp(403, 'Vendedor não encontrado para este usuário.');
  }

  return vendedor;
}

async function validarCategoria(categoriaId) {
  const categoria = await Categoria.findByPk(categoriaId);

  if (!categoria) {
    throw new ErroHttp(400, 'Categoria não encontrada.');
  }

  return categoria;
}

export async function criarProduto(dados, usuarioId) {
  const vendedor = await buscarVendedorPorUsuario(usuarioId);

  await validarCategoria(dados.categoria_id);

  return await Produto.create({
    vendedor_id: vendedor.id,
    categoria_id: dados.categoria_id,
    nome: dados.nome,
    preco: dados.preco,
    estoque: dados.estoque,
    ativo: true,
  });
}
export async function atualizarProduto(id, dados, usuarioId) {
  const vendedor = await buscarVendedorPorUsuario(usuarioId);

  const produto = await buscarProdutoPorId(id);

  if (produto.vendedor_id !== vendedor.id) {
    throw new ErroHttp(
      403,
      'Você não tem permissão para alterar este produto.',
    );
  }

  if (dados.categoria_id !== undefined) {
    await validarCategoria(dados.categoria_id);
  }

  return await produto.update(dados, {
    fields: ['nome', 'preco', 'categoria_id', 'estoque'],
  });
}
export async function excluirProduto(id, usuarioId) {
  const vendedor = await buscarVendedorPorUsuario(usuarioId);

  return sequelize.transaction(async (transaction) => {
    const produto = await Produto.findOne({
      where: {
        id,
        ativo: true,
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!produto) {
      throw new ErroHttp(404, 'Produto não encontrado.');
    }

    if (produto.vendedor_id !== vendedor.id) {
      throw new ErroHttp(
        403,
        'Você não tem permissão para excluir este produto.',
      );
    }

    const itemPedidoAberto = await ItemPedido.findOne({
      where: {
        produto_id: id,
      },
      include: [
        {
          model: Pedido,
          as: 'pedido',
          where: {
            status: 'aberto',
          },
          required: true,
        },
      ],
      transaction,
    });

    if (itemPedidoAberto) {
      throw new ErroHttp(
        409,
        'Não é possível excluir um produto vinculado a um pedido aberto.',
      );
    }

    await produto.update({ ativo: false }, { transaction });
  });
}
