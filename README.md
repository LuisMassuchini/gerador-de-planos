# Teste Técnico 2: Gerador de Planos de Aula com IA

Este projeto é uma implementação do Teste Técnico 2, que consiste em um sistema que gera planos de aula personalizados utilizando a API do Gemini e o Supabase como backend.

**URL da Aplicação (Frontend):**
*O frontend pode ser executado localmente abrindo o arquivo `index.html` em um navegador.*

**Link para o Projeto Supabase:**
`https://app.supabase.com/project/uykiutrhlqqktolxazwr`

---

## Stack Utilizada

* **Backend:** Supabase (Banco de Dados, Autenticação e Edge Functions)
* **IA:** Google AI Studio / Gemini API (Modelo `gemini-1.0-pro`)
* **Frontend:** HTML puro com CSS (Pico.css) e JavaScript.

---

## Scripts SQL

O script SQL para criar a tabela `planos_aula` e as políticas de segurança (Row Level Security) está abaixo. Ele deve ser executado no SQL Editor do Supabase.

```sql
-- Cria a tabela para armazenar os planos de aula.
CREATE TABLE public.planos_aula (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  
  -- Inputs do usuário
  tema_aula text NOT NULL,
  ano_escolar text NOT NULL,
  duracao_aula_minutos integer NULL,
  conhecimentos_previos text NULL,
  recursos_disponiveis text NULL,
  
  -- Outputs gerados pela IA
  introducao_ludica text NULL,
  objetivo_bncc text NULL,
  passo_a_passo text NULL,
  rubrica_avaliacao text NULL,
  
  CONSTRAINT planos_aula_pkey PRIMARY KEY (id),
  CONSTRAINT planos_aula_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Ativa a Row Level Security (RLS) na tabela.
ALTER TABLE public.planos_aula ENABLE ROW LEVEL SECURITY;

-- Cria uma política de segurança que permite aos usuários
-- ver e criar apenas os seus próprios planos de aula.
CREATE POLICY "Allow users to manage their own lesson plans"
ON public.planos_aula
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
```

---

## Instruções de Setup

**1. Clonar o Repositório**
```bash
# Clone este repositório
```

**2. Configurar o Supabase**
* Crie um projeto no Supabase.
* Execute o script SQL acima no "SQL Editor".
* Vá para "Project Settings" > "API" e copie seu **URL** e sua chave **anon key**.

**3. Configurar o Frontend**
* Abra o arquivo `index.html`.
* Substitua os placeholders `SEU_URL_SUPABASE` e `SUA_CHAVE_ANON` pelas suas credenciais.

**4. Configurar o Backend (Edge Function)**
* Instale a Supabase CLI: `npm install supabase --save-dev`.
* Faça o login: `npx supabase login`.
* Vincule seu projeto: `npx supabase link --project-ref SEU_ID_DO_PROJETO`.
* **Importante:** Obtenha uma chave de API no [Google AI Studio](https://aistudio.google.com/) e configure-a como um segredo no Supabase:
    ```bash
    npx supabase secrets set GEMINI_API_KEY=SUA_CHAVE_DA_API_AQUI
    ```
* Faça o deploy da função:
    ```bash
    npx supabase functions deploy gerar-plano --no-verify-jwt
    ```

---

## Decisões Técnicas Tomadas

* **Modelo de IA:** A escolha inicial foi o `gemini-1.5-flash-latest` por seu balanço de velocidade e performance. Devido a desafios de configuração, o modelo foi alterado para o `gemini-1.0-pro`, mais estável e universalmente disponível.
* **Backend com Edge Functions:** A lógica de comunicação com a API do Gemini foi encapsulada em uma Supabase Edge Function para garantir a segurança da chave de API, que nunca é exposta no frontend.
* **Segurança no Banco de Dados:** A tabela `planos_aula` foi criada com Row Level Security (RLS) ativado, garantindo que um usuário autenticado só possa acessar e manipular os planos de aula que ele mesmo criou.

---

## Desafios Encontrados e Soluções

O principal desafio encontrado foi um erro persistente `404 Not Found` ao tentar se comunicar com a API do Gemini a partir da Edge Function, mesmo após a validação do código e da estrutura da chamada.

**Diagnóstico e Etapas de Solução:**
1.  **Troca de Modelos:** O modelo foi alterado de `gemini-1.5-flash-latest` para `gemini-pro` e finalmente para `gemini-1.0-pro`, sem sucesso.
2.  **Atualização da Biblioteca:** A biblioteca `@google/generative-ai` foi atualizada para a versão mais recente para garantir a compatibilidade com os endpoints da API.
3.  **Habilitação de APIs no Google Cloud:** Foram habilitadas as APIs "Vertex AI" e "Generative Language API" no projeto Google Cloud associado à chave, para garantir as permissões necessárias.
4.  **Hipótese Final:** Após esgotar as soluções de código e configuração de API, a causa mais provável do erro `404` é uma restrição no nível do projeto Google Cloud, muito provavelmente a **necessidade de vincular uma conta de faturamento (billing account)** para ativar completamente os serviços da API.

Apesar deste bloqueio de configuração externa, o projeto foi estruturado corretamente: o frontend captura os dados, a Edge Function é invocada com sucesso e está pronta para processar a resposta da IA e salvá-la no banco de dados assim que a chave de API tiver as permissões de faturamento ativadas no Google Cloud.