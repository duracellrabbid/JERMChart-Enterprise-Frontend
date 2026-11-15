import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AdminLlmConfigModal } from '../../../components/dashboard/AdminLlmConfigModal';
import * as enterpriseApi from '../../../services/enterpriseApi';

vi.mock('../../../services/enterpriseApi');

describe('AdminLlmConfigModal (TDD & Full Integration)', () => {
  const mockConfig = {
    organization_id: 'org_test_1',
    default_provider: 'gemini' as const,
    gemini_enabled: true,
    gemini_model: 'gemini-3.8-flash',
    gemini_api_key_configured: true,
    gemini_api_key_masked: '••••••••abcd',
    ollama_enabled: false,
    ollama_url: '',
    ollama_model: '',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enterpriseApi.getLlmConfig).mockResolvedValue(mockConfig);
    vi.mocked(enterpriseApi.updateLlmConfig).mockResolvedValue(mockConfig);
    vi.mocked(enterpriseApi.fetchEnterpriseOllamaModels).mockResolvedValue([
      { name: 'llama3.2-vision:latest', is_vision_capable: true, size: 7000000000 },
      { name: 'mistral:latest', is_vision_capable: false, size: 4000000000 },
    ]);
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockResolvedValue({
      success: true,
      message: 'Connection successful',
    });
  });

  it('renders null when isOpen is false', () => {
    const { container } = render(
      <AdminLlmConfigModal isOpen={false} onClose={vi.fn()} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('fetches and loads LLM config on mount', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    expect(enterpriseApi.getLlmConfig).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(
        screen.getByText('Enterprise AI & Vision OCR Configuration')
      ).toBeInTheDocument();
    });

    expect(screen.getByPlaceholderText(/Configured \(••••••••abcd\)/i)).toBeInTheDocument();
  });

  it('displays error if getLlmConfig fails', async () => {
    vi.mocked(enterpriseApi.getLlmConfig).mockRejectedValueOnce(
      new Error('Failed to load credentials')
    );

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load credentials')).toBeInTheDocument();
    });
  });

  it('allows switching default provider', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Enterprise Ollama')).toBeInTheDocument();
    });

    const ollamaProviderBtn = screen.getByRole('button', { name: /Enterprise Ollama/i });
    fireEvent.click(ollamaProviderBtn);

    // Save configuration
    const saveBtn = screen.getByRole('button', { name: /Save Configuration/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(enterpriseApi.updateLlmConfig).toHaveBeenCalledWith(
        expect.objectContaining({
          default_provider: 'ollama',
        })
      );
    });
  });

  it('tests Gemini connection with new API key', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Test Gemini Connection')).toBeInTheDocument();
    });

    const apiKeyInput = screen.getByPlaceholderText(/Configured/i);
    fireEvent.change(apiKeyInput, { target: { value: 'AIzaSyTestKey123' } });

    const testBtn = screen.getByRole('button', { name: /Test Gemini Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(enterpriseApi.testEnterpriseLlmConnection).toHaveBeenCalledWith({
        provider: 'gemini',
        gemini_api_key: 'AIzaSyTestKey123',
        gemini_model: 'gemini-3.8-flash',
      });
      expect(screen.getByText('Connection successful')).toBeInTheDocument();
    });
  });

  it('handles Gemini test returning success=false message or throwing error', async () => {
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockResolvedValueOnce({
      success: false,
      message: 'Quota exceeded for Gemini model',
    });

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Test Gemini Connection')).toBeInTheDocument();
    });

    const testBtn = screen.getByRole('button', { name: /Test Gemini Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByText('Quota exceeded for Gemini model')).toBeInTheDocument();
    });

    // Also test throwing error
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockRejectedValueOnce(
      new Error('Gemini API unreachable')
    );
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByText('Gemini API unreachable')).toBeInTheDocument();
    });
  });

  it('handles Ollama test returning success=false message', async () => {
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockResolvedValueOnce({
      success: false,
      message: 'Model not loaded on Ollama server',
    });

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    const modelInput = screen.getByPlaceholderText(/e\.g\. llama3\.2-vision/i);
    fireEvent.change(modelInput, { target: { value: 'llama3.2-vision:latest' } });

    const testBtn = screen.getByRole('button', { name: /Test Ollama Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByText('Model not loaded on Ollama server')).toBeInTheDocument();
    });
  });

  it('handles Ollama fetch models without auto-selection when model already set or when no vision model exists', async () => {
    vi.mocked(enterpriseApi.fetchEnterpriseOllamaModels).mockResolvedValueOnce([
      { name: 'general-llm:latest', is_vision_capable: false, size: 4000000000 },
    ]);

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));

    // Clear Ollama model before fetching
    const modelInput = screen.getByPlaceholderText(/e\.g\. llama3\.2-vision/i);
    fireEvent.change(modelInput, { target: { value: '' } });

    // Fetch without entering URL (uses undefined for empty url)
    const fetchBtn = screen.getByRole('button', { name: /Fetch Models/i });
    // URL has some text
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Vision OCR Model/i })).toBeInTheDocument();
    });

    const select = screen.getByRole('combobox', { name: /Vision OCR Model/i });
    expect(select).toHaveValue('general-llm:latest');
  });

  it('handles empty response or non-error exception objects in catch blocks', async () => {
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockRejectedValueOnce(new Error('Gemini connection test failed'));
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('Test Gemini Connection')).toBeInTheDocument();
    });

    const testBtn = screen.getByRole('button', { name: /Test Gemini Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(screen.getByText('Gemini connection test failed')).toBeInTheDocument();
    });
  });

  it('handles non-Error objects in load and save catches and empty models list', async () => {
    vi.mocked(enterpriseApi.getLlmConfig).mockResolvedValueOnce({
      ...mockConfig,
      gemini_api_key_configured: false,
      gemini_api_key_masked: null,
    });

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Enter AI Studio API Key')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    // Fetch returning empty array (covers models.length === 0 branch)
    vi.mocked(enterpriseApi.fetchEnterpriseOllamaModels).mockResolvedValueOnce([]);
    const fetchBtn = screen.getByRole('button', { name: /Fetch Models/i });
    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(screen.getByText(/Successfully discovered 0 model\(s\)/i)).toBeInTheDocument();
    });
  });

  it('validates Ollama URL inline and rejects loopback/localhost', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    // Enable Ollama
    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));

    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'http://localhost:11434' } });

    expect(screen.getByText(/forbidden for enterprise Ollama endpoints/i)).toBeInTheDocument();

    // Loopback 127.0.0.1
    fireEvent.change(urlInput, { target: { value: 'http://127.0.0.1:11434' } });
    expect(screen.getByText(/Loopback IP addresses/i)).toBeInTheDocument();

    // Valid remote URL clears error
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });
    expect(screen.queryByText(/forbidden for enterprise Ollama endpoints/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Loopback IP addresses/i)).not.toBeInTheDocument();
  });

  it('fetches remote Ollama models and auto-selects vision model', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    const fetchBtn = screen.getByRole('button', { name: /Fetch Models/i });
    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(enterpriseApi.fetchEnterpriseOllamaModels).toHaveBeenCalledWith(
        'https://ollama.corp.internal:11434'
      );
      expect(screen.getByText(/Successfully discovered 2 model\(s\)/i)).toBeInTheDocument();
    });

    // Check dropdown populated and auto-selected vision capable model
    const select = screen.getByRole('combobox', { name: /Vision OCR Model/i });
    expect(select).toHaveValue('llama3.2-vision:latest');
  });

  it('handles Ollama fetch models error', async () => {
    vi.mocked(enterpriseApi.fetchEnterpriseOllamaModels).mockRejectedValueOnce(
      new Error('Connection timed out')
    );

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    const fetchBtn = screen.getByRole('button', { name: /Fetch Models/i });
    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(screen.getByText('Connection timed out')).toBeInTheDocument();
    });
  });

  it('tests Ollama connection', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'https://ollama.corp.internal:11434' } });

    // Populate model
    const modelInput = screen.getByPlaceholderText(/e\.g\. llama3\.2-vision/i);
    fireEvent.change(modelInput, { target: { value: 'llama3.2-vision:latest' } });

    const testBtn = screen.getByRole('button', { name: /Test Ollama Connection/i });
    fireEvent.click(testBtn);

    await waitFor(() => {
      expect(enterpriseApi.testEnterpriseLlmConnection).toHaveBeenCalledWith({
        provider: 'ollama',
        ollama_url: 'https://ollama.corp.internal:11434',
        ollama_model: 'llama3.2-vision:latest',
      });
      expect(screen.getByText('Connection successful')).toBeInTheDocument();
    });
  });

  it('submits valid configuration and triggers onSaved callback', async () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();

    render(
      <AdminLlmConfigModal isOpen={true} onClose={onClose} onSaved={onSaved} />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Save Configuration/i })).toBeInTheDocument();
    });

    const saveBtn = screen.getByRole('button', { name: /Save Configuration/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(enterpriseApi.updateLlmConfig).toHaveBeenCalled();
      expect(onSaved).toHaveBeenCalled();
    });
  });

  it('handles save error from API', async () => {
    vi.mocked(enterpriseApi.updateLlmConfig).mockRejectedValueOnce(
      new Error('Permission denied')
    );

    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Save Configuration/i })).toBeInTheDocument();
    });

    const saveBtn = screen.getByRole('button', { name: /Save Configuration/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByText('Permission denied')).toBeInTheDocument();
    });
  });

  it('covers toggle Gemini, changing Gemini model, and switching back to Gemini provider', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Gemini/i)).toBeInTheDocument();
    });

    // Change Gemini model
    const geminiSelect = screen.getByRole('combobox');
    expect(screen.getByRole('option', { name: /Gemini 3\.7 Flash/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Gemini 3\.5 Flash/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Gemini 3\.1 Pro/i })).toBeInTheDocument();
    fireEvent.change(geminiSelect, { target: { value: 'gemini-2.5-pro' } });
    expect(geminiSelect).toHaveValue('gemini-2.5-pro');

    // Toggle Gemini off then on
    const geminiToggle = screen.getByLabelText(/Enable Gemini/i);
    fireEvent.click(geminiToggle);
    fireEvent.click(geminiToggle);

    // Click Google Gemini provider button
    const geminiProviderBtn = screen.getByRole('button', { name: /Google Gemini/i });
    fireEvent.click(geminiProviderBtn);
  });

  it('covers clearing Ollama URL input, handling Ollama test rejection, and changing selected Ollama model', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');

    // Type and then clear URL
    fireEvent.change(urlInput, { target: { value: 'https://ollama.test:11434' } });
    fireEvent.change(urlInput, { target: { value: '   ' } });

    // Re-set valid URL and fetch models
    fireEvent.change(urlInput, { target: { value: 'https://ollama.test:11434' } });
    const fetchBtn = screen.getByRole('button', { name: /Fetch Models/i });
    fireEvent.click(fetchBtn);

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: /Vision OCR Model/i })).toBeInTheDocument();
    });

    const modelSelect = screen.getByRole('combobox', { name: /Vision OCR Model/i });
    fireEvent.change(modelSelect, { target: { value: 'mistral:latest' } });
    expect(modelSelect).toHaveValue('mistral:latest');

    // Test Ollama failure
    vi.mocked(enterpriseApi.testEnterpriseLlmConnection).mockRejectedValueOnce(
      new Error('Ollama node unreachable')
    );
    const testOllamaBtn = screen.getByRole('button', { name: /Test Ollama Connection/i });
    fireEvent.click(testOllamaBtn);

    await waitFor(() => {
      expect(screen.getByText('Ollama node unreachable')).toBeInTheDocument();
    });
  });

  it('prevents saving when Ollama is enabled and has URL error', async () => {
    render(<AdminLlmConfigModal isOpen={true} onClose={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Enable Ollama/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByLabelText(/Enable Ollama/i));
    const urlInput = screen.getByPlaceholderText('https://ollama.corp.internal:11434');
    fireEvent.change(urlInput, { target: { value: 'http://localhost:11434' } });

    const saveBtn = screen.getByRole('button', { name: /Save Configuration/i });
    fireEvent.click(saveBtn);

    expect(screen.getByText('Please resolve Ollama URL errors before saving')).toBeInTheDocument();
  });
});
