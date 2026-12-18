$appPath = "e:\Digispex Final Capstone\javascript\app.js"
$content = [System.IO.File]::ReadAllText($appPath, [System.Text.Encoding]::UTF8)

# 1. Update placeOrder variant mapping
$oldBlock1 = @'
      const p = getProduct(item.productId);
      const eff = _getItemPricePHP(item);
      return {
        name: p ? p.name : item.productId,
        qty: item.qty || 1,
        price: eff / 57,
        price_php: eff,
        productId: item.productId,
        variantIdx: item.variantIdx ?? null
      };
'@

$newBlock1 = @'
      const p = getProduct(item.productId);
      const eff = _getItemPricePHP(item);
      let variantLabel = '';
      if (p && item.variantIdx !== null && item.variantIdx !== undefined && p.variants?.[item.variantIdx]) {
        const v = p.variants[item.variantIdx];
        variantLabel = v.label || (v.capacity ? v.capacity + ' GB' : '');
      }
      return {
        name: p ? (p.name + (variantLabel ? ` (${variantLabel})` : '')) : item.productId,
        qty: item.qty || 1,
        price: eff / 57,
        price_php: eff,
        productId: item.productId,
        variantIdx: item.variantIdx ?? null,
        variant: variantLabel || null
      };
'@

# 2. Update executeFinalizeOrder real-time deduction
$oldBlock2 = @'
  await DB.addOrder(order);

  if (window._appliedPromo || order.promo_code) {
    const promoCode = (window._appliedPromo && window._appliedPromo.code) || order.promo_code;
    const u = (typeof getCurrentUser === 'function' && getCurrentUser()) ? getCurrentUser() : (order.userId || order.email);
    recordPromoUsage(promoCode, u);
    window._appliedPromo = null;
  }

  DB.cartClear();
  window._pendingOrder = null;
  const _spm = document.getElementById('selectedPaymentMethod');
  if (_spm) _spm.value = '';
  if (typeof updateCheckoutPaymentDisplay === 'function') updateCheckoutPaymentDisplay();
  document.getElementById('amzConfirmModal').classList.remove('open');
  document.getElementById('checkoutModal').classList.remove('open');
  renderNav();
  renderCart();
'@

$newBlock2 = @'
  // Real-Time Stock Deduction when buyer places order (including variants)
  if (!order.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(order.items)) {
    INVENTORY.deductOrderItems(order.items, 'sale', `Order Placed: ${order.id}`);
    order.stock_deducted = true;
  }

  await DB.addOrder(order);

  if (window._appliedPromo || order.promo_code) {
    const promoCode = (window._appliedPromo && window._appliedPromo.code) || order.promo_code;
    const u = (typeof getCurrentUser === 'function' && getCurrentUser()) ? getCurrentUser() : (order.userId || order.email);
    recordPromoUsage(promoCode, u);
    window._appliedPromo = null;
  }

  DB.cartClear();
  window._pendingOrder = null;
  const _spm = document.getElementById('selectedPaymentMethod');
  if (_spm) _spm.value = '';
  if (typeof updateCheckoutPaymentDisplay === 'function') updateCheckoutPaymentDisplay();
  document.getElementById('amzConfirmModal').classList.remove('open');
  document.getElementById('checkoutModal').classList.remove('open');
  renderNav();
  renderCart();
  if (typeof renderStore === 'function') renderStore();
  if (typeof renderLaptops === 'function') renderLaptops();
  if (typeof renderBuilder === 'function') renderBuilder();
'@

# 3. Update pm_success callback
$oldBlock3 = @'
        if (!o && pendingOrderStr) {
          o = JSON.parse(pendingOrderStr);
          o.status = 'pending';
          o.payment_status = 'paid';
          if (typeof DB.addOrder === 'function') {
            DB.addOrder(o).catch(console.error);
          } else {
            orders.unshift(o);
            const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
            const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
            localStorage.setItem(prefix + 'orders', JSON.stringify(orders));
          }
          localStorage.removeItem(pendingKey);
          localStorage.removeItem(pendingCartKey);
'@

$newBlock3 = @'
        if (!o && pendingOrderStr) {
          o = JSON.parse(pendingOrderStr);
          o.status = 'pending';
          o.payment_status = 'paid';
          if (!o.stock_deducted && typeof INVENTORY !== 'undefined' && Array.isArray(o.items)) {
            INVENTORY.deductOrderItems(o.items, 'sale', `Online Paid Order: ${o.id}`);
            o.stock_deducted = true;
          }
          if (typeof DB.addOrder === 'function') {
            DB.addOrder(o).catch(console.error);
          } else {
            orders.unshift(o);
            const user = typeof getCurrentUser === 'function' ? getCurrentUser() : null;
            const prefix = user && user.id ? `ds_u_${user.id}_` : 'ds_guest_';
            localStorage.setItem(prefix + 'orders', JSON.stringify(orders));
          }
          localStorage.removeItem(pendingKey);
          localStorage.removeItem(pendingCartKey);
'@

$contentNorm = $content.Replace("`r`n", "`n")

$old1Norm = $oldBlock1.Replace("`r`n", "`n")
$new1Norm = $newBlock1.Replace("`r`n", "`n")

$old2Norm = $oldBlock2.Replace("`r`n", "`n")
$new2Norm = $newBlock2.Replace("`r`n", "`n")

$old3Norm = $oldBlock3.Replace("`r`n", "`n")
$new3Norm = $newBlock3.Replace("`r`n", "`n")

if ($contentNorm.Contains($old1Norm)) {
    $contentNorm = $contentNorm.Replace($old1Norm, $new1Norm)
    Write-Host "Updated placeOrder item mapping in app.js"
} else {
    Write-Warning "oldBlock1 not found in app.js"
}

if ($contentNorm.Contains($old2Norm)) {
    $contentNorm = $contentNorm.Replace($old2Norm, $new2Norm)
    Write-Host "Updated executeFinalizeOrder real-time deduction in app.js"
} else {
    Write-Warning "oldBlock2 not found in app.js"
}

if ($contentNorm.Contains($old3Norm)) {
    $contentNorm = $contentNorm.Replace($old3Norm, $new3Norm)
    Write-Host "Updated pm_success real-time deduction in app.js"
} else {
    Write-Warning "oldBlock3 not found in app.js"
}

[System.IO.File]::WriteAllText($appPath, $contentNorm, [System.Text.Encoding]::UTF8)
Write-Host "Updated javascript/app.js successfully."
