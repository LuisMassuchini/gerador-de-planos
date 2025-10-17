import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai@0.11.1";

// Headers para permitir que o seu site chame esta função (CORS)
const corsHeaders = {
  'Access-Control-Allow-Origin': '*', // Em produção, troque '*' pela URL do seu site
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // O navegador primeiro envia uma requisição "OPTIONS" para verificar o CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Pega a chave secreta da API do Gemini das variáveis de ambiente do Supabase
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
    if (!GEMINI_API_KEY) {
      throw new Error('Chave da API do Gemini não foi configurada nos segredos do projeto.');
    }

    // Cria um cliente do Supabase que age em nome do usuário que fez a chamada
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    );

    // Pega os dados que o professor preencheu no formulário
    const userInputs = await req.json();

    // Monta o prompt detalhado para a IA
    const prompt = `
      Você é um especialista em pedagogia e criação de planos de aula criativos e alinhados à BNCC.
      Sua tarefa é gerar um plano de aula detalhado com base nas informações fornecidas.
      O formato da sua resposta DEVE ser um objeto JSON válido, sem nenhum texto, comentários ou formatação como markdown (como \`\`\`json) antes ou depois do JSON.

      As informações fornecidas pelo professor são:
      - Tema da Aula: "${userInputs.tema_aula}"
      - Ano Escolar: "${userInputs.ano_escolar}"
      - Duração da Aula (minutos): "${userInputs.duracao_aula_minutos || 'Não informado'}"
      - Conhecimentos Prévios: "${userInputs.conhecimentos_previos || 'Não informado'}"
      - Recursos Disponíveis: "${userInputs.recursos_disponiveis || 'Não informado'}"

      Por favor, gere o plano de aula no seguinte formato JSON:
      {
        "introducao_ludica": "Uma forma criativa e engajadora de apresentar o tema para os alunos. Use linguagem apropriada para o ano escolar.",
        "objetivo_bncc": "Um objetivo de aprendizagem claro e específico. Se possível, cite o código da competência da BNCC relevante.",
        "passo_a_passo": "Um roteiro detalhado da atividade, dividido em etapas numeradas (ex: 1. Início, 2. Desenvolvimento, 3. Conclusão) e fáceis de seguir.",
        "rubrica_avaliacao": "Critérios objetivos em formato de texto para a professora avaliar o aprendizado dos alunos, descrevendo o que se espera em cada nível (ex: 'Iniciante', 'Em desenvolvimento', 'Proficiente')."
      }
    `;

    // Chama a API do Gemini
    const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.0-pro" });

    const result = await model.generateContent(prompt);
    const responseText = await result.response.text();

    // Converte o texto da IA em um objeto JSON
    const generatedPlan = JSON.parse(responseText);

    // Salva o plano completo (inputs + outputs da IA) no banco de dados
    const { data: savedPlan, error: dbError } = await supabaseClient
      .from('planos_aula')
      .insert({
        tema_aula: userInputs.tema_aula,
        ano_escolar: userInputs.ano_escolar,
        duracao_aula_minutos: userInputs.duracao_aula_minutos,
        conhecimentos_previos: userInputs.conhecimentos_previos,
        recursos_disponiveis: userInputs.recursos_disponiveis,
        introducao_ludica: generatedPlan.introducao_ludica,
        objetivo_bncc: generatedPlan.objetivo_bncc,
        passo_a_passo: generatedPlan.passo_a_passo,
        rubrica_avaliacao: generatedPlan.rubrica_avaliacao,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    // Retorna o plano salvo para o frontend
    return new Response(JSON.stringify({ plan: savedPlan }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    // Retorna uma mensagem de erro se algo der errado
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});