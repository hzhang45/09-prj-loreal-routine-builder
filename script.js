/* Get references to DOM elements */
const categoryFilter = document.getElementById("categoryFilter");
const productSearch = document.getElementById("productSearch");
const productsContainer = document.getElementById("productsContainer");
const selectedProductsList = document.getElementById("selectedProductsList");
const chatForm = document.getElementById("chatForm");
const chatWindow = document.getElementById("chatWindow");
const userInput = document.getElementById("userInput");
const generateRoutineButton = document.getElementById("generateRoutine");

const WORKER_URL =
  "https://09-prj-loreal-routine-builder.hzhang45.workers.dev/";
const STORAGE_KEY = "loreal_selected_products";
const messages = [
  {
    role: "system",
    content:
      "You are a L'Oréal beauty advisor. Use the selected products and their details to build a personalized routine in a friendly and helpful tone. Remember the full conversation history so you can answer follow-up questions about the routine, skincare, haircare, makeup, fragrance, and related beauty topics.",
  },
];

let allProducts = [];
let searchQuery = "";
const selectedProductIds = new Set();
const expandedProductIds = new Set();
let typingIndicator = null;
const clearSelectionsButton = document.getElementById("clearSelections");

function appendChatMessage(role, text) {
  const messageWrapper = document.createElement("div");
  messageWrapper.className = `chat-message ${role}`;

  const messageBubble = document.createElement("div");
  messageBubble.className = "message-bubble";
  messageBubble.textContent = text;

  messageWrapper.appendChild(messageBubble);
  chatWindow.appendChild(messageWrapper);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function saveSelectedProductIds() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...selectedProductIds]));
}

function loadSelectedProductIds() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return;

  try {
    const productIds = JSON.parse(stored);
    if (Array.isArray(productIds)) {
      productIds.forEach((id) => selectedProductIds.add(Number(id)));
    }
  } catch (error) {
    console.error("Unable to load saved products:", error);
  }
}

function clearSelectedProducts() {
  selectedProductIds.clear();
  saveSelectedProductIds();
  renderSelectedProducts();
  updateCurrentProductGrid();
  updateGenerateButtonState();
}

function getSelectedProducts() {
  return allProducts
    .filter((product) => selectedProductIds.has(product.id))
    .map(({ id, name, brand, category, description }) => ({
      id,
      name,
      brand,
      category,
      description,
    }));
}

function showTypingIndicator() {
  if (typingIndicator) return;

  typingIndicator = document.createElement("div");
  typingIndicator.className = "chat-message assistant typing-indicator";
  typingIndicator.innerHTML = `
    <div class="message-bubble typing-bubble">
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    </div>
  `;

  chatWindow.appendChild(typingIndicator);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function hideTypingIndicator() {
  if (!typingIndicator) return;
  typingIndicator.remove();
  typingIndicator = null;
}

function updateGenerateButtonState() {
  generateRoutineButton.disabled = selectedProductIds.size === 0;
}

function getFilteredProducts() {
  return allProducts.filter((product) => {
    const matchesCategory =
      !categoryFilter.value || product.category === categoryFilter.value;
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [product.name, product.brand, product.category, product.description]
        .join(" ")
        .toLowerCase()
        .includes(query);

    return matchesCategory && matchesSearch;
  });
}

function updateCurrentProductGrid() {
  const filteredProducts = getFilteredProducts();
  displayProducts(filteredProducts);
}

async function generateRoutine() {
  const selectedProducts = getSelectedProducts();

  if (selectedProducts.length === 0) {
    appendChatMessage(
      "assistant",
      "Please select products before generating a routine.",
    );
    return;
  }

  const userContent = `Create a personalized routine using these selected products:\n${JSON.stringify(
    selectedProducts,
    null,
    2,
  )}`;

  messages.push({ role: "user", content: userContent });
  appendChatMessage(
    "user",
    "Generate a routine based on my selected products.",
  );

  generateRoutineButton.disabled = true;
  generateRoutineButton.textContent = "Generating…";
  showTypingIndicator();

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      throw new Error(`Worker request failed with status ${response.status}`);
    }

    const data = await response.json();
    const assistantText =
      data.choices?.[0]?.message?.content ||
      "Sorry, I couldn't generate a routine right now.";

    messages.push({ role: "assistant", content: assistantText });
    appendChatMessage("assistant", assistantText);
  } catch (error) {
    console.error(error);
    appendChatMessage(
      "assistant",
      "Sorry, I couldn't generate your routine at this time. Please try again.",
    );
  } finally {
    hideTypingIndicator();
    generateRoutineButton.disabled = false;
    generateRoutineButton.textContent = "Generate Routine";
  }
}

/* Show initial placeholder until the product list loads */
productsContainer.innerHTML = `
  <div class="placeholder-message">
    Search or select a category to browse products.
  </div>
`;

/* Load product data from JSON file */
async function loadProducts() {
  const response = await fetch("products.json");
  const data = await response.json();
  return data.products;
}

/* Render selected products in the side panel */
function renderSelectedProducts() {
  if (selectedProductIds.size === 0) {
    selectedProductsList.innerHTML = `
      <div class="placeholder-message">
        No products selected yet. Tap a card to add one.
      </div>
    `;
    return;
  }

  const selected = allProducts.filter((product) =>
    selectedProductIds.has(product.id),
  );

  selectedProductsList.innerHTML = selected
    .map(
      (product) => `
        <div class="selected-item">
          <span>${product.name}</span>
          <button type="button" class="remove-product" data-product-id="${product.id}">
            Remove
          </button>
        </div>
      `,
    )
    .join("");

  selectedProductsList.querySelectorAll(".remove-product").forEach((button) => {
    button.addEventListener("click", (event) => {
      const id = Number(event.currentTarget.dataset.productId);
      selectedProductIds.delete(id);
      saveSelectedProductIds();
      updateCurrentProductGrid();
      renderSelectedProducts();
      updateGenerateButtonState();
    });
  });
}

/* Create HTML for displaying product cards */
function displayProducts(products) {
  productsContainer.innerHTML = products
    .map((product) => {
      const selectedClass = selectedProductIds.has(product.id)
        ? "selected"
        : "";
      const expanded = expandedProductIds.has(product.id);
      const detailsText = expanded ? "Hide details" : "View details";
      const expandedClass = expanded ? "expanded" : "";

      return `
          <div class="product-card ${selectedClass}" data-product-id="${product.id}">
            <img src="${product.image}" alt="${product.name}" />
            <div class="product-info">
              <h3>${product.name}</h3>
              <p>${product.brand}</p>
              <div class="product-actions">
                <button type="button" class="toggle-description" data-product-id="${product.id}" aria-expanded="${expanded}">
                  ${detailsText}
                </button>
              </div>
            </div>
            <div class="product-description ${expandedClass}" id="description-${product.id}">
              <p>${product.description}</p>
            </div>
          </div>
        `;
    })
    .join("");

  productsContainer.querySelectorAll(".product-card").forEach((card) => {
    card.addEventListener("click", () => {
      const productId = Number(card.dataset.productId);
      if (selectedProductIds.has(productId)) {
        selectedProductIds.delete(productId);
      } else {
        selectedProductIds.add(productId);
      }

      saveSelectedProductIds();
      card.classList.toggle("selected");
      renderSelectedProducts();
      updateGenerateButtonState();
    });
  });

  productsContainer
    .querySelectorAll(".toggle-description")
    .forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const productId = Number(event.currentTarget.dataset.productId);
        const descriptionPanel = document.getElementById(
          `description-${productId}`,
        );
        const expanded =
          event.currentTarget.getAttribute("aria-expanded") === "true";

        if (descriptionPanel) {
          descriptionPanel.classList.toggle("expanded");
          event.currentTarget.setAttribute("aria-expanded", String(!expanded));
          event.currentTarget.textContent = expanded
            ? "View details"
            : "Hide details";

          if (expanded) {
            expandedProductIds.delete(productId);
          } else {
            expandedProductIds.add(productId);
          }
        }
      });
    });
}

/* Initialize the app by loading products once */
async function initializeApp() {
  allProducts = await loadProducts();
  loadSelectedProductIds();
  renderSelectedProducts();
  updateGenerateButtonState();
  updateCurrentProductGrid();
}

initializeApp();

clearSelectionsButton.addEventListener("click", () => {
  clearSelectedProducts();
});

/* Update product grid when filters change */
categoryFilter.addEventListener("change", () => {
  updateCurrentProductGrid();
});

productSearch.addEventListener("input", (event) => {
  searchQuery = event.target.value;
  updateCurrentProductGrid();
});

generateRoutineButton.addEventListener("click", () => {
  generateRoutine();
});

async function askFollowUpQuestion(question) {
  messages.push({ role: "user", content: question });
  appendChatMessage("user", question);
  showTypingIndicator();

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });

    if (!response.ok) {
      throw new Error(`Worker request failed with status ${response.status}`);
    }

    const data = await response.json();
    const assistantText =
      data.choices?.[0]?.message?.content ||
      "Sorry, I couldn't answer that right now.";

    messages.push({ role: "assistant", content: assistantText });
    appendChatMessage("assistant", assistantText);
  } catch (error) {
    console.error(error);
    appendChatMessage(
      "assistant",
      "Sorry, I couldn't answer that question at this time. Please try again.",
    );
  } finally {
    hideTypingIndicator();
  }
}

chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const question = userInput.value.trim();
  if (!question) return;

  userInput.value = "";
  await askFollowUpQuestion(question);
});
