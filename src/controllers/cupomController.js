import * as cupomService from '../services/cupomService.js';

export async function listarCupons(req, res) {
  const cupons = await cupomService.listarCupons();
  return res.status(200).json(cupons);
}

export async function buscarCupomPorId(req, res) {
  const cupom = await cupomService.buscarCupomPorId(req.params.cupomId);

  return res.status(200).json(cupom);
}

export async function criarCupom(req, res) {
  const cupom = await cupomService.criarCupom(req.body);
  return res.status(201).json(cupom);
}

export async function atualizarCupom(req, res) {
  const cupom = await cupomService.atualizarCupom(req.params.cupomId, req.body);

  return res.status(200).json(cupom);
}

export async function excluirCupom(req, res) {
  await cupomService.excluirCupom(req.params.cupomId);
  return res.status(204).send();
}
