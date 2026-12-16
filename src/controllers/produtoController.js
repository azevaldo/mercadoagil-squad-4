import * as produtoService from '../services/produtoService.js';

export async function listarProdutos(_req, res) {
  const produtos = await produtoService.listarProdutos();

  return res.status(200).json(produtos);
}

export async function buscarProdutoPorId(req, res) {
  const produto = await produtoService.buscarProdutoPorId(req.params.produtoId);

  return res.status(200).json(produto);
}
export async function criarProduto(req, res) {
  const produto = await produtoService.criarProduto(req.body, req.usuario.id);

  return res.status(201).json(produto);
}

export async function atualizarProduto(req, res) {
  const produto = await produtoService.atualizarProduto(
    req.params.produtoId,
    req.body,
    req.usuario.id,
  );

  return res.status(200).json(produto);
}

export async function excluirProduto(req, res) {
  await produtoService.excluirProduto(req.params.produtoId, req.usuario.id);

  return res.status(204).send();
}
