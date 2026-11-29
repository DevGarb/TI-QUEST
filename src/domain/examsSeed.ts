/**
 * Banco inicial de provas (níveis 1 a 3 de cada trilha). Os níveis 4 (Mestre) e 5 (Grão-Mestre)
 * são provas práticas criadas pelo Mestre no Console da Guilda. Conteúdo genérico de TI, sem dados da empresa.
 */
import type { Exam } from './quiz';

export const SEED_EXAMS: Exam[] = [
  // ───────── SQL e Banco de Dados ─────────
  {
    id: 'sql_1', track: 'sql', tier: 1, title: 'Primeiras consultas',
    study: 'SELECT escolhe colunas; FROM indica a tabela; WHERE filtra linhas; ORDER BY ordena. Texto vai entre aspas simples. COUNT(*) conta linhas.',
    questions: [
      { kind: 'choice', text: 'Qual comando lê dados de uma tabela?', options: ['INSERT', 'SELECT', 'UPDATE', 'DROP'], answer: 1 },
      { kind: 'choice', text: 'Qual cláusula filtra as linhas retornadas?', options: ['ORDER BY', 'GROUP BY', 'WHERE', 'LIMIT'], answer: 2 },
      { kind: 'choice', text: 'Como ordenar do maior para o menor pela coluna "data"?', options: ['ORDER BY data ASC', 'ORDER BY data DESC', 'SORT data DOWN', 'WHERE data DESC'], answer: 1 },
      { kind: 'short', text: 'Qual função conta a quantidade de linhas? (só o nome)', accept: ['COUNT', 'COUNT(*)'] },
    ],
  },
  {
    id: 'sql_2', track: 'sql', tier: 2, title: 'Juntando tabelas',
    study: 'INNER JOIN traz só o que casa nas duas tabelas; LEFT JOIN traz tudo da esquerda e o que casar da direita (o resto vem NULL). GROUP BY agrupa para somar/contar; HAVING filtra grupos.',
    questions: [
      { kind: 'choice', text: 'Quero todos os chamados, mesmo os sem técnico atribuído. Qual JOIN?', options: ['INNER JOIN tecnicos', 'LEFT JOIN tecnicos', 'CROSS JOIN tecnicos', 'Nenhum JOIN'], answer: 1 },
      { kind: 'choice', text: 'Para filtrar grupos depois de um GROUP BY, uso…', options: ['WHERE', 'HAVING', 'ON', 'DISTINCT'], answer: 1 },
      { kind: 'choice', text: 'Como testar se uma coluna está vazia (sem valor)?', options: ['coluna = NULL', 'coluna IS NULL', 'coluna == ""', 'ISEMPTY(coluna)'], answer: 1 },
      { kind: 'short', text: 'Qual palavra remove linhas repetidas do resultado do SELECT?', accept: ['DISTINCT'] },
    ],
  },
  {
    id: 'sql_3', track: 'sql', tier: 3, title: 'Índices, transações e prática',
    study: 'Índice acelera buscas e junções na coluna indexada, mas deixa escrita um pouco mais lenta. Transação agrupa comandos: COMMIT confirma, ROLLBACK desfaz. Sempre teste UPDATE/DELETE com o WHERE num SELECT antes.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'Um índice numa coluna geralmente…', options: ['acelera buscas por ela e deixa a escrita um pouco mais lenta', 'apaga duplicados', 'criptografa a coluna', 'não muda nada'], answer: 0 },
      { kind: 'choice', text: 'Rodei um UPDATE errado dentro de uma transação aberta. Para desfazer:', options: ['COMMIT', 'ROLLBACK', 'TRUNCATE', 'VACUUM'], answer: 1 },
      { kind: 'choice', text: 'Boa prática antes de um DELETE em produção:', options: ['rodar sem WHERE para ver o efeito', 'testar o mesmo WHERE num SELECT e ter backup', 'desligar os índices', 'nada, DELETE é seguro'], answer: 1 },
      { kind: 'practical', text: 'Escreva uma consulta que mostre a quantidade de chamados por status na tabela "chamados" (coluna "status"), do maior para o menor.', hint: 'GROUP BY e ORDER BY' },
    ],
  },
  // ───────── Integrações e APIs ─────────
  {
    id: 'int_1', track: 'integracoes', tier: 1, title: 'O básico de uma API REST',
    study: 'APIs REST usam métodos HTTP: GET lê, POST cria, PUT/PATCH alteram, DELETE remove. Respostas trazem um código: 2xx sucesso, 4xx erro de quem chamou, 5xx erro do servidor. JSON é o formato mais comum.',
    questions: [
      { kind: 'choice', text: 'Qual método HTTP é usado para criar um recurso?', options: ['GET', 'POST', 'DELETE', 'HEAD'], answer: 1 },
      { kind: 'choice', text: 'Código 404 significa…', options: ['sucesso', 'não encontrado', 'erro interno do servidor', 'sem autorização'], answer: 1 },
      { kind: 'choice', text: 'Um 503 indica…', options: ['erro de digitação do usuário', 'serviço indisponível no servidor', 'recurso criado', 'redirecionamento'], answer: 1 },
      { kind: 'short', text: 'Qual o formato de dados mais usado em APIs REST? (sigla)', accept: ['JSON'] },
    ],
  },
  {
    id: 'int_2', track: 'integracoes', tier: 2, title: 'Webhooks e autenticação',
    study: 'Webhook: o sistema de origem chama uma URL sua quando algo acontece (push), em vez de você consultar (pull). Tokens e chaves vão em cabeçalhos (ex.: Authorization: Bearer). Assinatura HMAC prova que a mensagem veio de quem diz e não foi alterada.',
    questions: [
      { kind: 'choice', text: 'Webhook é…', options: ['uma consulta periódica à API', 'uma chamada que o sistema de origem faz para a sua URL quando um evento acontece', 'um tipo de banco de dados', 'um firewall'], answer: 1 },
      { kind: 'choice', text: 'Onde costuma ir o token de acesso numa chamada HTTP?', options: ['na URL, sempre', 'no cabeçalho Authorization', 'no nome do arquivo', 'no cookie do navegador do cliente final'], answer: 1 },
      { kind: 'choice', text: 'Para que serve uma assinatura HMAC no webhook?', options: ['comprimir a mensagem', 'provar origem e integridade da mensagem', 'traduzir o JSON', 'acelerar a rede'], answer: 1 },
      { kind: 'short', text: 'Um processo que pode receber o mesmo evento duas vezes sem duplicar o efeito é chamado de… (uma palavra)', accept: ['idempotente', 'idempotencia', 'idempotência'] },
    ],
  },
  {
    id: 'int_3', track: 'integracoes', tier: 3, title: 'Integração confiável',
    study: 'Integrações falham: use retry com espera crescente (backoff), registre erros e garanta idempotência. O padrão outbox grava o evento na mesma transação do dado e um consumidor lê depois, sem perder nada. Nunca exponha segredos em logs.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'Uma chamada falhou por instabilidade. A melhor estratégia é…', options: ['tentar de novo imediatamente para sempre', 'retry com espera crescente e limite de tentativas', 'desistir sem registrar', 'apagar o dado de origem'], answer: 1 },
      { kind: 'choice', text: 'O padrão "outbox" serve para…', options: ['guardar e-mails', 'não perder eventos: grava junto com o dado e um consumidor lê depois', 'deixar a API mais bonita', 'substituir o banco'], answer: 1 },
      { kind: 'choice', text: 'É aceitável registrar o token completo de uma API no log?', options: ['sim, ajuda a depurar', 'não; mascarar ou omitir segredos', 'só em produção', 'só em homologação'], answer: 1 },
      { kind: 'practical', text: 'Descreva em 3 a 5 passos como você integraria "chamado fechado no sistema A" para "criar registro no sistema B" sem perder eventos nem duplicar.', hint: 'Origem, transporte, consumidor, idempotência, erros' },
    ],
  },
  // ───────── Redes ─────────
  {
    id: 'red_1', track: 'redes', tier: 1, title: 'Fundamentos de rede',
    study: 'IP identifica um equipamento na rede; DNS traduz nomes em IPs; DHCP entrega IPs automaticamente; gateway é a saída para outras redes. ping testa se um destino responde.',
    questions: [
      { kind: 'choice', text: 'Qual serviço traduz nomes (ex.: site.com) em endereços IP?', options: ['DHCP', 'DNS', 'FTP', 'SMTP'], answer: 1 },
      { kind: 'choice', text: 'Qual serviço entrega endereços IP automaticamente aos computadores?', options: ['DNS', 'DHCP', 'VPN', 'NAT'], answer: 1 },
      { kind: 'choice', text: 'O "gateway padrão" é…', options: ['o servidor de e-mail', 'a saída da rede local para outras redes', 'o cabo de rede', 'o antivírus'], answer: 1 },
      { kind: 'short', text: 'Qual comando testa se um endereço responde na rede?', accept: ['ping'] },
    ],
  },
  {
    id: 'red_2', track: 'redes', tier: 2, title: 'Endereçamento e diagnóstico',
    study: 'Máscara /24 = 255.255.255.0 (254 hosts). Faixas privadas: 10.x, 172.16–31.x, 192.168.x. tracert/traceroute mostra o caminho até o destino. Um IP 169.254.x indica que o DHCP não respondeu.',
    questions: [
      { kind: 'choice', text: 'A máscara 255.255.255.0 corresponde a…', options: ['/8', '/16', '/24', '/32'], answer: 2 },
      { kind: 'choice', text: 'Qual destas é uma faixa de IP privado?', options: ['8.8.8.8', '192.168.1.10', '200.10.10.10', '1.1.1.1'], answer: 1 },
      { kind: 'choice', text: 'O computador pegou um IP 169.254.x.x. O mais provável é…', options: ['DNS fora do ar', 'não recebeu IP do DHCP', 'Wi-Fi rápido demais', 'antivírus bloqueando'], answer: 1 },
      { kind: 'short', text: 'Qual comando do Windows mostra o caminho (saltos) até um destino?', accept: ['tracert', 'traceroute'] },
    ],
  },
  {
    id: 'red_3', track: 'redes', tier: 3, title: 'VLANs, Wi-Fi e prática',
    study: 'VLAN separa redes lógicas no mesmo switch (ex.: visitantes x corporativa). Wi-Fi 2,4 GHz alcança mais; 5 GHz é mais rápido e com menos interferência. Latência alta + perda de pacotes apontam para congestionamento ou enlace ruim.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'Para isolar a rede de visitantes da corporativa no mesmo switch, uso…', options: ['VLAN', 'DNS', 'RAID', 'DHCP relay apenas'], answer: 0 },
      { kind: 'choice', text: 'Comparado ao 2,4 GHz, o Wi-Fi 5 GHz…', options: ['alcança mais e é mais lento', 'é mais rápido e alcança menos', 'é igual', 'não funciona em notebooks'], answer: 1 },
      { kind: 'choice', text: 'ping com perda de pacotes e latência oscilando indica…', options: ['DNS errado', 'problema de enlace/congestionamento', 'senha de Wi-Fi errada', 'impressora sem papel'], answer: 1 },
      { kind: 'practical', text: 'Um setor reclama de internet lenta só à tarde. Liste os passos de diagnóstico que você seguiria, do mais simples ao mais complexo.', hint: 'Medir, isolar, comparar horários, verificar enlace/consumo' },
    ],
  },
  // ───────── Segurança ─────────
  {
    id: 'seg_1', track: 'seguranca', tier: 1, title: 'Higiene de segurança',
    study: 'Senha forte: longa e única por serviço; use gerenciador de senhas. MFA (dois fatores) protege mesmo se a senha vazar. Phishing: desconfie de urgência, links estranhos e anexos inesperados. Nunca peça senha de usuário.',
    questions: [
      { kind: 'choice', text: 'O que mais protege uma conta mesmo se a senha vazar?', options: ['trocar o papel de parede', 'autenticação em dois fatores (MFA)', 'senha curta e fácil', 'desligar o antivírus'], answer: 1 },
      { kind: 'choice', text: 'Um e-mail urgente pede para "confirmar a senha" num link. Isso é…', options: ['procedimento normal', 'provável phishing', 'atualização do Windows', 'backup'], answer: 1 },
      { kind: 'choice', text: 'O técnico deve pedir a senha do usuário para atendê-lo?', options: ['sim, sempre', 'não; usar redefinição/ferramentas próprias', 'só por telefone', 'só por e-mail'], answer: 1 },
      { kind: 'short', text: 'Qual a sigla de autenticação com dois ou mais fatores?', accept: ['MFA', '2FA'] },
    ],
  },
  {
    id: 'seg_2', track: 'seguranca', tier: 2, title: 'Acesso e backup',
    study: 'Princípio do menor privilégio: cada um só com o acesso necessário. Backup 3-2-1: 3 cópias, 2 mídias, 1 fora do local. Atualizações corrigem vulnerabilidades. Desligue acessos de quem saiu da empresa no mesmo dia.',
    questions: [
      { kind: 'choice', text: '"Menor privilégio" significa…', options: ['todos como administradores', 'cada pessoa só com o acesso necessário', 'nenhum acesso', 'acesso só à noite'], answer: 1 },
      { kind: 'choice', text: 'Na regra 3-2-1 de backup, o "1" é…', options: ['uma cópia fora do local', 'um backup por ano', 'um único HD', 'uma senha'], answer: 0 },
      { kind: 'choice', text: 'Um colaborador saiu da empresa. Os acessos dele devem ser…', options: ['mantidos por 6 meses', 'desativados no mesmo dia', 'passados ao colega', 'ignorados'], answer: 1 },
      { kind: 'short', text: 'Como se chama o tipo de ataque que criptografa arquivos e pede resgate?', accept: ['ransomware'] },
    ],
  },
  {
    id: 'seg_3', track: 'seguranca', tier: 3, title: 'Resposta a incidentes',
    study: 'Num incidente: conter (isolar a máquina da rede), preservar evidências, erradicar, recuperar e registrar lições. Não desligue no impulso sem orientação (perde evidências em memória). LGPD: incidentes com dados pessoais podem exigir comunicação.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'Primeira ação com uma máquina claramente infectada espalhando na rede:', options: ['formatar na hora', 'isolar da rede (conter)', 'ignorar até amanhã', 'mandar e-mail para todos'], answer: 1 },
      { kind: 'choice', text: 'Por que registrar o incidente depois de resolvido?', options: ['burocracia sem uso', 'aprender e evitar repetição; evidência para auditoria', 'para punir alguém', 'não precisa'], answer: 1 },
      { kind: 'choice', text: 'Incidente com vazamento de dados pessoais envolve qual lei no Brasil?', options: ['CLT', 'LGPD', 'Lei do Inquilinato', 'nenhuma'], answer: 1 },
      { kind: 'practical', text: 'Um usuário clicou num link de phishing e digitou a senha. Descreva o que você faz, na ordem.', hint: 'Senha, sessões, MFA, verificação de regras de e-mail, registro' },
    ],
  },
  // ───────── Sistemas Internos ─────────
  {
    id: 'sis_1', track: 'sistemas', tier: 1, title: 'Atendimento de chamados',
    study: 'Todo atendimento começa com um chamado registrado. Categoria correta ajuda a medir e priorizar. Evidência (print, log, passos) acelera a solução e a validação. Encerrar com o solicitante confirmando evita retrabalho.',
    questions: [
      { kind: 'choice', text: 'Antes de atender uma demanda, o primeiro passo é…', options: ['resolver e depois ver', 'registrar ou localizar o chamado', 'mandar mensagem no grupo', 'esperar o gestor'], answer: 1 },
      { kind: 'choice', text: 'Por que escolher a categoria certa do chamado?', options: ['estética', 'medir, priorizar e pontuar corretamente', 'não importa', 'para esconder o chamado'], answer: 1 },
      { kind: 'choice', text: 'O que reduz retrabalho no encerramento?', options: ['fechar sem falar com ninguém', 'confirmar com o solicitante e registrar a evidência', 'reabrir depois', 'mudar a categoria'], answer: 1 },
      { kind: 'short', text: 'Como se chama o documento padrão que descreve um procedimento? (sigla usada no Grimório)', accept: ['POP', 'P.O.P.', 'P.O.P'] },
    ],
  },
  {
    id: 'sis_2', track: 'sistemas', tier: 2, title: 'Qualidade e SLA',
    study: 'SLA é o prazo combinado de atendimento. Priorize por impacto e urgência. Retrabalho (chamado reaberto) costuma vir de causa raiz não tratada ou validação ausente. Documentar a solução vira base de conhecimento.',
    questions: [
      { kind: 'choice', text: 'SLA é…', options: ['o nome do sistema', 'o prazo/nível de serviço combinado', 'um tipo de cabo', 'uma senha'], answer: 1 },
      { kind: 'choice', text: 'A prioridade de um chamado deve considerar…', options: ['quem pediu primeiro, sempre', 'impacto e urgência', 'o humor do dia', 'o tamanho do texto'], answer: 1 },
      { kind: 'choice', text: 'Um chamado reaberto geralmente indica…', options: ['sucesso', 'causa raiz não tratada ou falta de validação', 'chamado duplicado sempre', 'erro do usuário sempre'], answer: 1 },
      { kind: 'short', text: 'Como se chama a causa que originou o problema, e não só o sintoma? (duas palavras)', accept: ['causa raiz'] },
    ],
  },
  {
    id: 'sis_3', track: 'sistemas', tier: 3, title: 'Melhoria contínua',
    study: 'Melhoria contínua: medir, encontrar o problema mais frequente, corrigir a causa e padronizar (P.O.P.). Automatize tarefas repetitivas. Indicadores úteis: tempo de solução, reabertura, satisfação.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'Qual indicador mostra problemas de qualidade no encerramento?', options: ['quantidade de e-mails', 'taxa de reabertura/retrabalho', 'cor do sistema', 'número de abas abertas'], answer: 1 },
      { kind: 'choice', text: 'Uma tarefa repetitiva e manual, toda semana, é candidata a…', options: ['ser ignorada', 'automação e padronização', 'mais horas extras', 'sair do escopo'], answer: 1 },
      { kind: 'choice', text: 'Depois de corrigir uma causa recorrente, o próximo passo é…', options: ['esquecer', 'padronizar e documentar (P.O.P.)', 'reabrir os chamados', 'trocar a equipe'], answer: 1 },
      { kind: 'practical', text: 'Escolha um problema recorrente do seu dia a dia e proponha uma melhoria (o que medir, o que mudar e como saber se funcionou).' },
    ],
  },
  // ───────── Automação e n8n ─────────
  {
    id: 'aut_1', track: 'automacao', tier: 1, title: 'Fluxos e gatilhos',
    study: 'Um fluxo de automação começa por um gatilho (agendamento, webhook, evento) e segue por nós que transformam e enviam dados. No n8n, cada nó recebe itens JSON. Teste com dados de exemplo antes de ativar.',
    questions: [
      { kind: 'choice', text: 'O que inicia um fluxo de automação?', options: ['um gatilho (trigger)', 'o antivírus', 'o fim do expediente sempre', 'um backup'], answer: 0 },
      { kind: 'choice', text: 'Qual destes é um gatilho comum?', options: ['agendamento (cron) ou webhook', 'papel de parede', 'atalho do teclado', 'cabo HDMI'], answer: 0 },
      { kind: 'choice', text: 'Antes de ativar um fluxo em produção, é boa prática…', options: ['ativar direto', 'testar com dados de exemplo', 'apagar os logs', 'desligar os alertas'], answer: 1 },
      { kind: 'short', text: 'Em que formato os nós do n8n trocam dados? (sigla)', accept: ['JSON'] },
    ],
  },
  {
    id: 'aut_2', track: 'automacao', tier: 2, title: 'Fluxos robustos',
    study: 'Trate erros: configure um fluxo de erro/alerta. Use credenciais do próprio n8n (nunca senha escrita no nó). Divida fluxos grandes em subfluxos. Agendamentos fora do horário de pico evitam sobrecarga.',
    questions: [
      { kind: 'choice', text: 'Onde guardar a senha de uma API usada no fluxo?', options: ['escrita no nó de código', 'nas credenciais do n8n', 'no nome do fluxo', 'num comentário'], answer: 1 },
      { kind: 'choice', text: 'Se o fluxo falhar de madrugada, como ficar sabendo?', options: ['não tem como', 'fluxo de erro com alerta (e-mail/chat)', 'olhar toda manhã manualmente', 'desligar o fluxo'], answer: 1 },
      { kind: 'choice', text: 'Um fluxo enorme e difícil de manter deve ser…', options: ['dividido em subfluxos', 'duplicado', 'escondido', 'apagado'], answer: 0 },
      { kind: 'short', text: 'Qual expressão de agendamento do tipo Unix usa 5 campos (minuto, hora…)? (uma palavra)', accept: ['cron'] },
    ],
  },
  {
    id: 'aut_3', track: 'automacao', tier: 3, title: 'Desenho de automação',
    study: 'Antes de automatizar: mapeie o processo, os dados de entrada e saída, as exceções e quem é avisado quando algo sai do padrão. Registre execuções para auditoria. Meça o tempo economizado.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'O primeiro passo para automatizar um processo é…', options: ['escrever código', 'mapear o processo, entradas, saídas e exceções', 'comprar um servidor', 'apagar o processo manual'], answer: 1 },
      { kind: 'choice', text: 'Como provar o valor de uma automação?', options: ['não precisa', 'medir tempo/erros antes e depois', 'pela quantidade de nós', 'pela cor do fluxo'], answer: 1 },
      { kind: 'choice', text: 'Exceções (casos fora do padrão) devem…', options: ['ser ignoradas', 'gerar alerta para uma pessoa decidir', 'travar todo o sistema', 'ser apagadas'], answer: 1 },
      { kind: 'practical', text: 'Desenhe (em passos) uma automação para enviar todo dia às 8h um resumo dos chamados abertos por técnico.', hint: 'Gatilho, consulta, agrupamento, envio, erro' },
    ],
  },
  // ───────── IA e Prompts ─────────
  {
    id: 'ia_1', track: 'ia', tier: 1, title: 'Usando IA no dia a dia',
    study: 'IA generativa produz texto a partir de um prompt. Seja específico: contexto, tarefa, formato e exemplos. A IA pode errar com confiança ("alucinação"): sempre revise. Não cole dados sensíveis em ferramentas não aprovadas.',
    questions: [
      { kind: 'choice', text: 'Um bom prompt costuma ter…', options: ['só uma palavra', 'contexto, tarefa e formato esperado', 'muitos emojis', 'nada específico'], answer: 1 },
      { kind: 'choice', text: 'Quando a IA inventa uma informação com confiança, chamamos de…', options: ['alucinação', 'backup', 'compilação', 'cache'], answer: 0 },
      { kind: 'choice', text: 'Posso colar dados pessoais de clientes numa IA pública não aprovada?', options: ['sim', 'não', 'só à noite', 'só se for rápido'], answer: 1 },
      { kind: 'short', text: 'Como se chama o texto/instrução que enviamos para a IA?', accept: ['prompt'] },
    ],
  },
  {
    id: 'ia_2', track: 'ia', tier: 2, title: 'Prompts melhores',
    study: 'Técnicas: dar exemplos (few-shot), pedir passo a passo, definir papel ("aja como analista de suporte"), restringir o formato (lista, tabela, JSON). Peça para a IA citar fontes ou dizer quando não sabe.',
    questions: [
      { kind: 'choice', text: 'Dar alguns exemplos de entrada e saída no prompt é a técnica…', options: ['few-shot', 'brute force', 'overclock', 'ping'], answer: 0 },
      { kind: 'choice', text: 'Para receber a resposta como tabela, o melhor é…', options: ['torcer', 'pedir explicitamente o formato de tabela', 'escrever em maiúsculas', 'mandar duas vezes'], answer: 1 },
      { kind: 'choice', text: 'Para reduzir invenções, peça para a IA…', options: ['responder mais rápido', 'dizer quando não souber e indicar fontes', 'usar mais adjetivos', 'ignorar o contexto'], answer: 1 },
      { kind: 'short', text: 'Em inglês, como se chama a técnica de pedir o raciocínio passo a passo? (três palavras, ex.: c... of t...)', accept: ['chain of thought', 'chain-of-thought'] },
    ],
  },
  {
    id: 'ia_3', track: 'ia', tier: 3, title: 'IA com responsabilidade',
    study: 'Use IA para acelerar, não para decidir sozinha em temas sensíveis. Avalie respostas com critérios (correção, completude, segurança). RAG busca documentos internos para a IA responder com base neles. Registre quando a IA ajudou num entregável.',
    blockPaste: true,
    questions: [
      { kind: 'choice', text: 'RAG é…', options: ['um tipo de cabo', 'buscar documentos relevantes e usá-los para a IA responder', 'um antivírus', 'uma linguagem de programação'], answer: 1 },
      { kind: 'choice', text: 'Uma decisão sensível sobre uma pessoa deve ser tomada…', options: ['só pela IA', 'por uma pessoa, com a IA como apoio', 'por sorteio', 'pelo primeiro e-mail'], answer: 1 },
      { kind: 'choice', text: 'Como avaliar uma resposta da IA?', options: ['pelo tamanho', 'com critérios: correção, completude e segurança', 'pela velocidade', 'não precisa avaliar'], answer: 1 },
      { kind: 'practical', text: 'Escreva um prompt para a IA ajudar a redigir a resposta de encerramento de um chamado, garantindo tom cordial e sem expor dados pessoais.' },
    ],
  },
];
